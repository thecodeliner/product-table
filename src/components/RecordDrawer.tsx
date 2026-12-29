import { FormEvent, useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  CollectionSchema,
  DataRecord,
  FieldDefinition,
  RecordValue,
  ValidationErrors,
} from '../types/crud';
import {
  buildEmptyDraft,
  formatDate,
  normalizeDraftForSave,
  validateRecordDraft,
} from '../lib/storage';

interface RecordDrawerProps {
  open: boolean;
  schema: CollectionSchema;
  record: DataRecord | null;
  onClose: () => void;
  onSave: (values: Record<string, RecordValue>, existingId?: string) => void;
  onDelete?: (record: DataRecord) => void;
}

export function RecordDrawer({
  open,
  schema,
  record,
  onClose,
  onSave,
  onDelete,
}: RecordDrawerProps) {
  const [draft, setDraft] = useState<Record<string, RecordValue>>({});
  const [errors, setErrors] = useState<ValidationErrors>({});

  useEffect(() => {
    if (!open) return;
    if (record) {
      const next: Record<string, RecordValue> = {};
      for (const field of schema.fields) {
        const val = record[field.key];
        if (field.type === 'boolean') {
          next[field.key] = Boolean(val);
        } else if (val === null || val === undefined) {
          next[field.key] = '';
        } else {
          next[field.key] = val;
        }
      }
      setDraft(next);
    } else {
      setDraft(buildEmptyDraft(schema));
    }
    setErrors({});
  }, [open, record, schema]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEditing = record !== null;

  const updateField = (key: string, value: RecordValue) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateRecordDraft(schema, draft);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    const normalized = normalizeDraftForSave(schema, draft);
    onSave(normalized, record?.id);
  };

  const renderInput = (field: FieldDefinition) => {
    const value = draft[field.key];
    const error = errors[field.key];
    const inputId = `field-${field.key}`;
    const baseClass = `w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
      error ? 'border-red-400 bg-red-50/20' : 'border-slate-300 bg-white'
    }`;

    if (field.type === 'boolean') {
      return (
        <label
          htmlFor={inputId}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
        >
          <span className="text-sm font-medium text-slate-700">{field.label}</span>
          <input
            id={inputId}
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => updateField(field.key, e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-blue-600"
          />
        </label>
      );
    }

    if (field.type === 'select') {
      return (
        <select
          id={inputId}
          value={String(value ?? '')}
          onChange={(e) => updateField(field.key, e.target.value)}
          className={baseClass}
        >
          {!field.required && <option value="">None</option>}
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    if (field.type === 'textarea') {
      return (
        <textarea
          id={inputId}
          rows={3}
          value={String(value ?? '')}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          onChange={(e) => updateField(field.key, e.target.value)}
          className={`${baseClass} resize-y`}
        />
      );
    }

    if (field.type === 'currency') {
      return (
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-400">
            $
          </span>
          <input
            id={inputId}
            type="number"
            step="0.01"
            min={field.min}
            max={field.max}
            value={value === '' || value === null || value === undefined ? '' : String(value)}
            onChange={(e) =>
              updateField(field.key, e.target.value === '' ? '' : e.target.value)
            }
            placeholder="0.00"
            className={`${baseClass} pl-7 font-mono tabular-nums`}
          />
        </div>
      );
    }

    if (field.type === 'number') {
      return (
        <input
          id={inputId}
          type="number"
          step="any"
          min={field.min}
          max={field.max}
          value={value === '' || value === null || value === undefined ? '' : String(value)}
          onChange={(e) =>
            updateField(field.key, e.target.value === '' ? '' : e.target.value)
          }
          placeholder={field.placeholder ?? '0'}
          className={`${baseClass} font-mono tabular-nums`}
        />
      );
    }

    return (
      <input
        id={inputId}
        type={field.type === 'email' ? 'email' : field.type === 'date' ? 'date' : 'text'}
        value={String(value ?? '')}
        maxLength={field.maxLength}
        placeholder={field.placeholder}
        onChange={(e) => updateField(field.key, e.target.value)}
        className={`${baseClass} ${field.type === 'date' ? 'font-mono text-xs' : ''}`}
      />
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-drawer-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/30 transition-opacity"
        onClick={onClose}
      />
      <div className="relative flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="record-drawer-title"
              className="text-base font-semibold text-slate-900 truncate"
            >
              {isEditing ? `Edit ${schema.singularName}` : `New ${schema.singularName}`}
            </h2>
            {isEditing && (
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono tabular-nums">{record.id}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {formatDate(record.updatedAt)}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0" noValidate>
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {schema.fields.map((field) => {
              const error = errors[field.key];
              if (field.type === 'boolean') {
                return <div key={field.key}>{renderInput(field)}</div>;
              }
              return (
                <div key={field.key}>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <label
                      htmlFor={`field-${field.key}`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      {field.label}
                      {field.required && (
                        <span className="ml-1 text-red-600" aria-hidden="true">*</span>
                      )}
                    </label>
                    {field.maxLength && field.type !== 'date' && (
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {String(draft[field.key] ?? '').length}/{field.maxLength}
                      </span>
                    )}
                  </div>
                  {renderInput(field)}
                  {error && (
                    <p className="mt-1 text-xs font-medium text-red-700" role="alert">
                      {error}
                    </p>
                  )}
                </div>
              );
            })}

            {isEditing && (
              <div className="border-t border-slate-100 pt-4 text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Created {formatDate(record.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>Last modified {formatDate(record.updatedAt)}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
            <div>
              {isEditing && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(record)}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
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
                {isEditing ? 'Save Changes' : `Create ${schema.singularName}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
