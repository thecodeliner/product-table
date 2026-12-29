import { FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { CollectionSchema, FieldDefinition, FieldType, toCamelKey } from '../types/crud';

interface CollectionModalProps {
  open: boolean;
  existingIds: string[];
  onClose: () => void;
  onCreate: (schema: CollectionSchema) => void;
}

interface DraftField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  optionsText: string;
}

const FIELD_TYPE_OPTIONS: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'email', label: 'Email' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency' },
  { value: 'select', label: 'Select' },
  { value: 'date', label: 'Date' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'textarea', label: 'Long Text' },
];

export function CollectionModal({
  open,
  existingIds,
  onClose,
  onCreate,
}: CollectionModalProps) {
  const [name, setName] = useState('');
  const [singularName, setSingularName] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<DraftField[]>([
    { id: 'f1', label: 'Title', type: 'text', required: true, optionsText: '' },
    { id: 'f2', label: 'Status', type: 'select', required: true, optionsText: 'Active, Pending, Archived' },
    { id: 'f3', label: 'Value', type: 'number', required: false, optionsText: '' },
  ]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSingularName('');
    setDescription('');
    setFields([
      { id: 'f1', label: 'Title', type: 'text', required: true, optionsText: '' },
      { id: 'f2', label: 'Status', type: 'select', required: true, optionsText: 'Active, Pending, Archived' },
      { id: 'f3', label: 'Value', type: 'number', required: false, optionsText: '' },
    ]);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const addField = () => {
    setFields((prev) => [
      ...prev,
      {
        id: `f_${Date.now()}_${prev.length}`,
        label: '',
        type: 'text',
        required: false,
        optionsText: '',
      },
    ]);
  };

  const updateField = (id: string, patch: Partial<DraftField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a collection name.');
      return;
    }

    const baseId = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'custom';
    let id = baseId;
    let suffix = 2;
    while (existingIds.includes(id)) {
      id = `${baseId}_${suffix}`;
      suffix++;
    }

    const validFields = fields.filter((f) => f.label.trim().length > 0);
    if (validFields.length === 0) {
      setError('Add at least one field to your schema.');
      return;
    }

    const seenKeys = new Set<string>();
    const normalizedFields: FieldDefinition[] = [];

    for (const draft of validFields) {
      const label = draft.label.trim();
      let key = toCamelKey(label);
      if (key === 'id' || key === 'createdAt' || key === 'updatedAt') {
        key = `${key}Value`;
      }
      if (seenKeys.has(key)) {
        setError(`Duplicate field name "${label}". Each field must be unique.`);
        return;
      }
      seenKeys.add(key);

      const options =
        draft.type === 'select'
          ? draft.optionsText
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined;

      if (draft.type === 'select' && (!options || options.length === 0)) {
        setError(`Add at least one comma-separated option for "${label}".`);
        return;
      }

      normalizedFields.push({
        key,
        label,
        type: draft.type,
        required: draft.required,
        options,
        maxLength: draft.type === 'textarea' ? 400 : draft.type === 'text' ? 120 : undefined,
        showInTable: normalizedFields.length < 5 && draft.type !== 'textarea',
        isStatus: key === 'status',
      });
    }

    const statusField = normalizedFields.find((f) => f.key === 'status' && f.type === 'select')?.key;
    const derivedSingular =
      singularName.trim() ||
      (trimmedName.endsWith('s') && trimmedName.length > 2
        ? trimmedName.slice(0, -1)
        : trimmedName);

    onCreate({
      id,
      name: trimmedName,
      singularName: derivedSingular,
      description:
        description.trim() || `Custom typed collection for ${trimmedName.toLowerCase()}.`,
      primaryField: normalizedFields[0].key,
      statusField,
      fields: normalizedFields,
      isBuiltIn: false,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="collection-modal-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/35 transition-opacity"
        onClick={onClose}
      />
      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl animate-modal-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="collection-modal-title" className="text-base font-semibold text-slate-900">
            New Typed Collection
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="col-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Collection Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="col-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Invoices"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label htmlFor="col-singular" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Item Name
                </label>
                <input
                  id="col-singular"
                  type="text"
                  value={singularName}
                  onChange={(e) => setSingularName(e.target.value)}
                  placeholder="Invoice"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="col-desc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description
              </label>
              <input
                id="col-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Track client billing records and payment statuses."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-700">
                  Schema Fields
                </span>
                <button
                  type="button"
                  onClick={addField}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Field</span>
                </button>
              </div>

              <div className="space-y-3">
                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="rounded-md border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => {
                          updateField(field.id, { label: e.target.value });
                          setError(null);
                        }}
                        placeholder={`Field ${index + 1} label`}
                        className="flex-1 min-w-[140px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <select
                        value={field.type}
                        onChange={(e) =>
                          updateField(field.id, { type: e.target.value as FieldType })
                        }
                        aria-label="Field type"
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
                      >
                        {FIELD_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 px-1 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) =>
                            updateField(field.id, { required: e.target.checked })
                          }
                          className="h-3.5 w-3.5 accent-blue-600"
                        />
                        Required
                      </label>
                      <button
                        type="button"
                        onClick={() => removeField(field.id)}
                        disabled={fields.length <= 1}
                        aria-label="Remove field"
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-red-700 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {field.type === 'select' && (
                      <input
                        type="text"
                        value={field.optionsText}
                        onChange={(e) =>
                          updateField(field.id, { optionsText: e.target.value })
                        }
                        placeholder="Comma-separated options (e.g. Draft, Sent, Paid)"
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Create Collection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
