import {
  CollectionSchema,
  DataRecord,
  FieldDefinition,
  RecordValue,
  StoreState,
  ValidationErrors,
} from '../types/crud';

const STORAGE_KEY = 'recordbook_workspace_v1';

export function generateId(prefix = 'rec'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function loadStore(fallback: StoreState): StoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    if (
      !parsed ||
      !Array.isArray(parsed.collections) ||
      typeof parsed.recordsByCollection !== 'object' ||
      parsed.recordsByCollection === null
    ) {
      return fallback;
    }
    return {
      collections: parsed.collections,
      recordsByCollection: parsed.recordsByCollection,
    };
  } catch {
    return fallback;
  }
}

export function saveStore(state: StoreState): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return null;
  } catch {
    return 'Browser storage is full or unavailable. Changes are kept in memory for this session.';
  }
}

export function buildEmptyDraft(schema: CollectionSchema): Record<string, RecordValue> {
  const draft: Record<string, RecordValue> = {};
  for (const field of schema.fields) {
    if (field.type === 'boolean') {
      draft[field.key] = false;
    } else if (field.type === 'select') {
      draft[field.key] = field.required ? (field.options?.[0] ?? '') : '';
    } else if (field.type === 'date') {
      draft[field.key] = field.required ? new Date().toISOString().slice(0, 10) : '';
    } else if (field.type === 'number' || field.type === 'currency') {
      draft[field.key] = field.required ? 0 : '';
    } else {
      draft[field.key] = '';
    }
  }
  return draft;
}

export function coerceFieldValue(field: FieldDefinition, raw: unknown): RecordValue {
  if (field.type === 'boolean') {
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'string') return raw.toLowerCase() === 'true' || raw === '1';
    return Boolean(raw);
  }
  if (field.type === 'number' || field.type === 'currency') {
    if (raw === '' || raw === null || raw === undefined) return undefined;
    const num = Number(raw);
    return Number.isFinite(num) ? num : undefined;
  }
  if (raw === null || raw === undefined) return '';
  return String(raw).trim();
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRecordDraft(
  schema: CollectionSchema,
  draft: Record<string, RecordValue>
): ValidationErrors {
  const errors: ValidationErrors = {};

  for (const field of schema.fields) {
    const val = draft[field.key];

    if (field.type === 'boolean') {
      continue;
    }

    if (field.type === 'number' || field.type === 'currency') {
      const isEmpty = val === '' || val === null || val === undefined;
      if (field.required && isEmpty) {
        errors[field.key] = `${field.label} is required.`;
        continue;
      }
      if (!isEmpty) {
        const num = Number(val);
        if (!Number.isFinite(num)) {
          errors[field.key] = `Enter a valid number.`;
          continue;
        }
        if (field.min !== undefined && num < field.min) {
          errors[field.key] = `Must be at least ${field.min}.`;
          continue;
        }
        if (field.max !== undefined && num > field.max) {
          errors[field.key] = `Must be at most ${field.max}.`;
          continue;
        }
      }
      continue;
    }

    const str = typeof val === 'string' ? val.trim() : val === null || val === undefined ? '' : String(val);

    if (field.required && str.length === 0) {
      errors[field.key] = `${field.label} is required.`;
      continue;
    }

    if (str.length > 0 && field.maxLength && str.length > field.maxLength) {
      errors[field.key] = `Maximum ${field.maxLength} characters.`;
      continue;
    }

    if (str.length > 0 && field.type === 'email' && !EMAIL_PATTERN.test(str)) {
      errors[field.key] = 'Enter a valid email address.';
      continue;
    }

    if (
      str.length > 0 &&
      field.type === 'select' &&
      field.options &&
      field.options.length > 0 &&
      !field.options.includes(str)
    ) {
      errors[field.key] = `Select one of: ${field.options.join(', ')}.`;
    }
  }

  return errors;
}

export function normalizeDraftForSave(
  schema: CollectionSchema,
  draft: Record<string, RecordValue>
): Record<string, RecordValue> {
  const result: Record<string, RecordValue> = {};
  for (const field of schema.fields) {
    result[field.key] = coerceFieldValue(field, draft[field.key]);
  }
  return result;
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCsv(schema: CollectionSchema, records: DataRecord[]): string {
  const headers = ['id', ...schema.fields.map((f) => f.key), 'createdAt', 'updatedAt'];
  const lines = [headers.join(',')];
  for (const record of records) {
    lines.push(headers.map((h) => escapeCsvCell(record[h])).join(','));
  }
  return lines.join('\n');
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatCurrency(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(value: unknown): string {
  if (!value || typeof value !== 'string') return '—';
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(iso);
}

export function getStatusTextColor(value: string): string {
  const normalized = value.toLowerCase();
  if (
    ['active', 'in stock', 'done', 'completed', 'paid', 'published', 'approved', 'healthy'].includes(
      normalized
    )
  ) {
    return 'text-emerald-700';
  }
  if (
    ['low stock', 'in progress', 'pending', 'draft', 'review', 'on hold', 'medium', 'warning'].includes(
      normalized
    )
  ) {
    return 'text-amber-700';
  }
  if (
    ['out of stock', 'archived', 'blocked', 'inactive', 'cancelled', 'overdue', 'urgent', 'high'].includes(
      normalized
    )
  ) {
    return 'text-red-700';
  }
  return 'text-slate-600';
}

export function parseImportPayload(
  rawJson: string,
  schema: CollectionSchema
): { records: DataRecord[]; error: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { records: [], error: 'Invalid JSON syntax. Paste an array of record objects.' };
  }

  if (!Array.isArray(parsed)) {
    return { records: [], error: 'Expected a JSON array ([{ ... }, { ... }]).' };
  }
  if (parsed.length === 0) {
    return { records: [], error: 'The JSON array is empty.' };
  }
  if (parsed.length > 500) {
    return { records: [], error: 'Import is limited to 500 records per batch.' };
  }

  const now = new Date().toISOString();
  const records: DataRecord[] = [];
  const prefix = schema.id.slice(0, 3);

  for (let i = 0; i < parsed.length; i++) {
    const row = parsed[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      return { records: [], error: `Item at index ${i} is not a JSON object.` };
    }
    const obj = row as Record<string, unknown>;
    const coerced: Record<string, RecordValue> = {};
    for (const field of schema.fields) {
      coerced[field.key] = coerceFieldValue(field, obj[field.key]);
    }
    const errors = validateRecordDraft(schema, coerced);
    const firstErr = Object.values(errors)[0];
    if (firstErr) {
      return { records: [], error: `Row ${i + 1}: ${firstErr}` };
    }
    records.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId(prefix),
      ...coerced,
      createdAt: typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : now,
      updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : now,
    });
  }

  return { records, error: null };
}
