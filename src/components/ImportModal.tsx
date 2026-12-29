import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CollectionSchema, DataRecord } from '../types/crud';
import { parseImportPayload } from '../lib/storage';

interface ImportModalProps {
  open: boolean;
  schema: CollectionSchema;
  onClose: () => void;
  onImport: (records: DataRecord[], mode: 'append' | 'replace') => void;
}

export function ImportModal({
  open,
  schema,
  onClose,
  onImport,
}: ImportModalProps) {
  const [rawJson, setRawJson] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRawJson('');
    setMode('append');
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

  const sampleObject: Record<string, unknown> = {};
  for (const field of schema.fields) {
    if (field.type === 'number') sampleObject[field.key] = 10;
    else if (field.type === 'currency') sampleObject[field.key] = 49.99;
    else if (field.type === 'boolean') sampleObject[field.key] = true;
    else if (field.type === 'select') sampleObject[field.key] = field.options?.[0] ?? 'Option';
    else if (field.type === 'date') sampleObject[field.key] = new Date().toISOString().slice(0, 10);
    else if (field.type === 'email') sampleObject[field.key] = 'alex@example.com';
    else sampleObject[field.key] = `Sample ${field.label}`;
  }

  const handleLoadTemplate = () => {
    setRawJson(JSON.stringify([sampleObject], null, 2));
    setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseImportPayload(rawJson, schema);
    if (result.error) {
      setError(result.error);
      return;
    }
    onImport(result.records, mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/35 transition-opacity"
        onClick={onClose}
      />
      <div className="relative flex w-full max-w-xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl animate-modal-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="import-modal-title" className="text-base font-semibold text-slate-900">
            Import {schema.name} JSON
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

        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>Paste a JSON array matching the {schema.singularName} schema.</span>
              <button
                type="button"
                onClick={handleLoadTemplate}
                className="font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2 whitespace-nowrap"
              >
                Insert template
              </button>
            </div>

            <textarea
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setError(null);
              }}
              rows={9}
              placeholder={JSON.stringify([sampleObject], null, 2)}
              spellCheck={false}
              className="w-full rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />

            <div className="flex items-center gap-5 text-sm text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'append'}
                  onChange={() => setMode('append')}
                  className="accent-blue-600"
                />
                <span>Append to existing</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={mode === 'replace'}
                  onChange={() => setMode('replace')}
                  className="accent-blue-600"
                />
                <span>Replace collection</span>
              </label>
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
              Validate &amp; Import
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
