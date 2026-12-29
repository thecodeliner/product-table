import { Plus, RotateCcw, Upload, X, Trash2 } from 'lucide-react';
import { CollectionSchema } from '../types/crud';

interface SidebarProps {
  collections: CollectionSchema[];
  countsByCollection: Record<string, number>;
  activeCollectionId: string;
  onSelectCollection: (id: string) => void;
  onNewCollection: () => void;
  onDeleteCollection: (schema: CollectionSchema) => void;
  onOpenImport: () => void;
  onRequestReset: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collections,
  countsByCollection,
  activeCollectionId,
  onSelectCollection,
  onNewCollection,
  onDeleteCollection,
  onOpenImport,
  onRequestReset,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarContent = (
    <aside className="flex h-full w-64 flex-col bg-white border-r border-slate-200">
      <div className="flex h-14 items-center justify-between px-5 border-b border-slate-200">
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Recordbook
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-xs font-semibold text-slate-500">Collections</span>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onNewCollection();
            }}
            aria-label="Create new collection"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <nav aria-label="Collections" className="space-y-0.5">
          {collections.map((col) => {
            const isActive = col.id === activeCollectionId;
            const count = countsByCollection[col.id] ?? 0;
            return (
              <div
                key={col.id}
                className={`group flex items-center rounded-md transition-colors ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectCollection(col.id);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex flex-1 min-w-0 items-center justify-between gap-2 px-2.5 py-2 text-sm font-medium text-left"
                >
                  <span className="truncate">{col.name}</span>
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-slate-700' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
                {!col.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => onDeleteCollection(col)}
                    aria-label={`Delete ${col.name} collection`}
                    className="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-slate-200/70 hover:text-red-700 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onNewCollection();
          }}
          className="mt-3 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50/70 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>New Collection</span>
        </button>

        <div className="mt-8 border-t border-slate-200 pt-5">
          <div className="px-2 mb-2">
            <span className="text-xs font-semibold text-slate-500">Data Tools</span>
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenImport();
              }}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-slate-400 shrink-0" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onRequestReset();
              }}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-slate-400 shrink-0" />
              <span>Reset Sample Data</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
        Stored locally in this browser
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{sidebarContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <div
            className="absolute inset-0 bg-slate-900/30 transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative h-full w-64 max-w-[82vw] animate-drawer-in">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
