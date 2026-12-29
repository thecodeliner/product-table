import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { CollectionSchema, DataRecord, generateTypeScriptCode } from '../types/crud';
import { triggerDownload } from '../lib/storage';

interface SchemaCodeViewProps {
  schema: CollectionSchema;
  records: DataRecord[];
}

export function SchemaCodeView({ schema, records }: SchemaCodeViewProps) {
  const [subTab, setSubTab] = useState<'typescript' | 'json'>('typescript');
  const [copied, setCopied] = useState(false);

  const tsCode = useMemo(() => generateTypeScriptCode(schema), [schema]);
  const jsonCode = useMemo(() => JSON.stringify(records, null, 2), [records]);

  const activeContent = subTab === 'typescript' ? tsCode : jsonCode;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    if (subTab === 'typescript') {
      triggerDownload(tsCode, `${schema.id}.repository.ts`, 'text/typescript;charset=utf-8');
    } else {
      triggerDownload(jsonCode, `${schema.id}.json`, 'application/json;charset=utf-8');
    }
  };

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5">
          <button
            type="button"
            onClick={() => setSubTab('typescript')}
            className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'typescript'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            TypeScript Repository
          </button>
          <button
            type="button"
            onClick={() => setSubTab('json')}
            className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'json'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            JSON Data ({records.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{subTab === 'typescript' ? 'Download .ts' : 'Download .json'}</span>
          </button>
        </div>
      </div>

      <div className="bg-slate-950 p-5 overflow-x-auto max-h-[62vh]">
        <pre className="font-mono text-[13px] leading-relaxed text-slate-100">
          <code>{activeContent}</code>
        </pre>
      </div>
    </div>
  );
}
