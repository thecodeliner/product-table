export type FieldType =
  | 'text'
  | 'email'
  | 'number'
  | 'currency'
  | 'select'
  | 'date'
  | 'boolean'
  | 'textarea';

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  min?: number;
  max?: number;
  maxLength?: number;
  showInTable?: boolean;
  width?: 'sm' | 'md' | 'lg';
  isStatus?: boolean;
}

export interface CollectionSchema {
  id: string;
  name: string;
  singularName: string;
  description: string;
  primaryField: string;
  statusField?: string;
  fields: FieldDefinition[];
  isBuiltIn?: boolean;
}

export type RecordValue = string | number | boolean | null | undefined;

export interface DataRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: RecordValue;
}

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  key: string;
  direction: SortDirection;
}

export type ValidationErrors = Record<string, string>;

export interface StoreState {
  collections: CollectionSchema[];
  recordsByCollection: Record<string, DataRecord[]>;
}

/**
 * Strongly typed generic CRUD contract used across the workspace
 * and mirrored in the live TypeScript Schema view.
 */
export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateEntityInput<T extends BaseEntity> = Omit<
  T,
  'id' | 'createdAt' | 'updatedAt'
>;

export type UpdateEntityInput<T extends BaseEntity> = Partial<
  CreateEntityInput<T>
>;

export class CrudRepository<T extends BaseEntity> {
  private items: T[];

  constructor(initialItems: T[] = []) {
    this.items = [...initialItems];
  }

  list(): T[] {
    return [...this.items];
  }

  getById(id: string): T | undefined {
    return this.items.find((item) => item.id === id);
  }

  create(input: CreateEntityInput<T>, idFactory: () => string): T {
    const now = new Date().toISOString();
    const created = {
      ...input,
      id: idFactory(),
      createdAt: now,
      updatedAt: now,
    } as T;
    this.items = [created, ...this.items];
    return created;
  }

  update(id: string, patch: UpdateEntityInput<T>): T | undefined {
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) return undefined;
    const updated: T = {
      ...this.items[index],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    const next = [...this.items];
    next[index] = updated;
    this.items = next;
    return updated;
  }

  remove(id: string): boolean {
    const before = this.items.length;
    this.items = this.items.filter((item) => item.id !== id);
    return this.items.length < before;
  }

  removeMany(ids: string[]): number {
    const target = new Set(ids);
    const before = this.items.length;
    this.items = this.items.filter((item) => !target.has(item.id));
    return before - this.items.length;
  }
}

export function toPascalCase(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('') || 'RecordItem';
}

export function toCamelKey(input: string): string {
  const cleaned = input
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return 'field';
  return cleaned
    .map((part, idx) => {
      const lower = part.toLowerCase();
      return idx === 0 ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('');
}

function fieldToTsType(field: FieldDefinition): string {
  switch (field.type) {
    case 'number':
    case 'currency':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'select':
      if (field.options && field.options.length > 0) {
        return field.options.map((o) => `'${o.replace(/'/g, "\\'")}'`).join(' | ');
      }
      return 'string';
    case 'date':
    case 'email':
    case 'textarea':
    case 'text':
    default:
      return 'string';
  }
}

export function generateTypeScriptCode(schema: CollectionSchema): string {
  const typeName = toPascalCase(schema.singularName);
  const collectionVar = toCamelKey(schema.name);

  const interfaceLines = schema.fields.map((field) => {
    const optional = field.required ? '' : '?';
    return `  ${field.key}${optional}: ${fieldToTsType(field)};`;
  });

  return `export interface ${typeName} {
  id: string;
${interfaceLines.join('\n')}
  createdAt: string;
  updatedAt: string;
}

export type Create${typeName}Input = Omit<${typeName}, 'id' | 'createdAt' | 'updatedAt'>;
export type Update${typeName}Input = Partial<Create${typeName}Input>;

export class ${typeName}Repository {
  private readonly storageKey = 'recordbook_${schema.id}';

  list(): ${typeName}[] {
    const raw = localStorage.getItem(this.storageKey);
    return raw ? (JSON.parse(raw) as ${typeName}[]) : [];
  }

  getById(id: string): ${typeName} | undefined {
    return this.list().find((item) => item.id === id);
  }

  create(input: Create${typeName}Input): ${typeName} {
    const now = new Date().toISOString();
    const record: ${typeName} = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    this.save([record, ...this.list()]);
    return record;
  }

  update(id: string, patch: Update${typeName}Input): ${typeName} | undefined {
    const items = this.list();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return undefined;
    const updated: ${typeName} = {
      ...items[index],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    items[index] = updated;
    this.save(items);
    return updated;
  }

  remove(id: string): boolean {
    const items = this.list();
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) return false;
    this.save(next);
    return true;
  }

  private save(items: ${typeName}[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(items));
  }
}

export const ${collectionVar}Repo = new ${typeName}Repository();`;
}
