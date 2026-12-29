/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Menu, Plus, Search, X } from 'lucide-react';
import {
  CollectionSchema,
  DataRecord,
  RecordValue,
  SortConfig,
  StoreState,
} from './types/crud';
import { createSeedState } from './data/seed';
import {
  exportToCsv,
  formatRelativeTime,
  generateId,
  loadStore,
  saveStore,
  triggerDownload,
} from './lib/storage';
import { Sidebar } from './components/Sidebar';
import { RecordsTable } from './components/RecordsTable';
import { RecordDrawer } from './components/RecordDrawer';
import { CollectionModal } from './components/CollectionModal';
import { SchemaCodeView } from './components/SchemaCodeView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ImportModal } from './components/ImportModal';

type WorkspaceView = 'records' | 'schema';

interface ToastState {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}

const PAGE_SIZE = 10;

export default function App() {
  const [store, setStore] = useState<StoreState>(() => loadStore(createSeedState()));
  const [activeCollectionId, setActiveCollectionId] = useState<string>(
    () => store.collections[0]?.id ?? 'products'
  );
  const [view, setView] = useState<WorkspaceView>('records');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sort, setSort] = useState<SortConfig>({ key: 'updatedAt', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DataRecord | null>(null);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const err = saveStore(store);
    setStorageWarning(err);
  }, [store]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message: string, undoLabel?: string, onUndo?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, undoLabel, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, onUndo ? 6000 : 3200);
  };

  const activeSchema = useMemo<CollectionSchema>(() => {
    return (
      store.collections.find((c) => c.id === activeCollectionId) ??
      store.collections[0]
    );
  }, [store.collections, activeCollectionId]);

  const activeRecords = useMemo<DataRecord[]>(() => {
    if (!activeSchema) return [];
    return store.recordsByCollection[activeSchema.id] ?? [];
  }, [store.recordsByCollection, activeSchema]);

  const countsByCollection = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const col of store.collections) {
      counts[col.id] = (store.recordsByCollection[col.id] ?? []).length;
    }
    return counts;
  }, [store.collections, store.recordsByCollection]);

  const statusField = useMemo(() => {
    if (!activeSchema) return undefined;
    if (activeSchema.statusField) {
      return activeSchema.fields.find((f) => f.key === activeSchema.statusField);
    }
    return activeSchema.fields.find((f) => f.isStatus && f.type === 'select');
  }, [activeSchema]);

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    if (!statusField) return map;
    for (const rec of activeRecords) {
      const val = String(rec[statusField.key] ?? '');
      if (val) map[val] = (map[val] ?? 0) + 1;
    }
    return map;
  }, [activeRecords, statusField]);

  const filteredAndSortedRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = activeRecords.filter((record) => {
      if (statusField && statusFilter !== 'ALL') {
        if (String(record[statusField.key] ?? '') !== statusFilter) return false;
      }
      if (!q) return true;
      if (record.id.toLowerCase().includes(q)) return true;
      return activeSchema.fields.some((field) => {
        const val = record[field.key];
        if (val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(q);
      });
    });

    const sorted = [...filtered].sort((a, b) => {
      const valA = a[sort.key];
      const valB = b[sort.key];
      const dir = sort.direction === 'asc' ? 1 : -1;

      if (valA === valB) return 0;
      if (valA === null || valA === undefined || valA === '') return 1;
      if (valB === null || valB === undefined || valB === '') return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * dir;
      }
      if (typeof valA === 'boolean' && typeof valB === 'boolean') {
        return (Number(valA) - Number(valB)) * dir;
      }
      return String(valA).localeCompare(String(valB), undefined, { numeric: true }) * dir;
    });

    return sorted;
  }, [activeRecords, activeSchema, searchQuery, statusField, statusFilter, sort]);

  const lastUpdatedIso = useMemo(() => {
    if (activeRecords.length === 0) return null;
    return activeRecords.reduce(
      (latest, item) => (item.updatedAt > latest ? item.updatedAt : latest),
      activeRecords[0].updatedAt
    );
  }, [activeRecords]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (!isTyping && e.key === '/' && view === 'records') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

  const handleSelectCollection = (id: string) => {
    setActiveCollectionId(id);
    setSearchQuery('');
    setStatusFilter('ALL');
    setSort({ key: 'updatedAt', direction: 'desc' });
    setPage(1);
    setSelectedIds(new Set());
    setDrawerOpen(false);
    setEditingRecord(null);
  };

  const handleSort = (key: string) => {
    setSort((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    );
  };

  const handleOpenCreate = () => {
    setEditingRecord(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (record: DataRecord) => {
    setEditingRecord(record);
    setDrawerOpen(true);
  };

  const handleSaveRecord = (values: Record<string, RecordValue>, existingId?: string) => {
    const now = new Date().toISOString();
    const colId = activeSchema.id;

    if (existingId) {
      setStore((prev) => ({
        ...prev,
        recordsByCollection: {
          ...prev.recordsByCollection,
          [colId]: (prev.recordsByCollection[colId] ?? []).map((item) =>
            item.id === existingId
              ? { ...item, ...values, id: existingId, updatedAt: now }
              : item
          ),
        },
      }));
      showToast(`${activeSchema.singularName} updated.`);
    } else {
      const prefix = colId.slice(0, 3);
      const created: DataRecord = {
        id: generateId(prefix),
        ...values,
        createdAt: now,
        updatedAt: now,
      };
      setStore((prev) => ({
        ...prev,
        recordsByCollection: {
          ...prev.recordsByCollection,
          [colId]: [created, ...(prev.recordsByCollection[colId] ?? [])],
        },
      }));
      setPage(1);
      showToast(`${activeSchema.singularName} created.`);
    }

    setDrawerOpen(false);
    setEditingRecord(null);
  };

  const handleDuplicateRecord = (record: DataRecord) => {
    const now = new Date().toISOString();
    const colId = activeSchema.id;
    const prefix = colId.slice(0, 3);
    const primaryVal = record[activeSchema.primaryField];
    const copy: DataRecord = {
      ...record,
      id: generateId(prefix),
      ...(typeof primaryVal === 'string'
        ? { [activeSchema.primaryField]: `${primaryVal} (Copy)` }
        : {}),
      createdAt: now,
      updatedAt: now,
    };

    setStore((prev) => ({
      ...prev,
      recordsByCollection: {
        ...prev.recordsByCollection,
        [colId]: [copy, ...(prev.recordsByCollection[colId] ?? [])],
      },
    }));
    showToast(`Duplicated ${activeSchema.singularName.toLowerCase()}.`);
  };

  const handleRequestDeleteRecord = (record: DataRecord) => {
    const label = String(record[activeSchema.primaryField] ?? record.id);
    setPendingConfirm({
      title: `Delete ${activeSchema.singularName}?`,
      description: `"${label}" will be removed from ${activeSchema.name}. You can undo right after deleting.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        const colId = activeSchema.id;
        const snapshot = store.recordsByCollection[colId] ?? [];
        setStore((prev) => ({
          ...prev,
          recordsByCollection: {
            ...prev.recordsByCollection,
            [colId]: (prev.recordsByCollection[colId] ?? []).filter(
              (item) => item.id !== record.id
            ),
          },
        }));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(record.id);
          return next;
        });
        if (editingRecord?.id === record.id) {
          setDrawerOpen(false);
          setEditingRecord(null);
        }
        setPendingConfirm(null);
        showToast(`Deleted "${label}".`, 'Undo', () => {
          setStore((prev) => ({
            ...prev,
            recordsByCollection: {
              ...prev.recordsByCollection,
              [colId]: snapshot,
            },
          }));
          setToast(null);
        });
      },
    });
  };

  const handleRequestBulkDelete = () => {
    const count = selectedIds.size;
    if (count === 0) return;
    setPendingConfirm({
      title: `Delete ${count} selected ${count === 1 ? activeSchema.singularName.toLowerCase() : activeSchema.name.toLowerCase()}?`,
      description: `The selected records will be permanently removed from ${activeSchema.name}.`,
      confirmLabel: `Delete ${count}`,
      destructive: true,
      onConfirm: () => {
        const colId = activeSchema.id;
        const snapshot = store.recordsByCollection[colId] ?? [];
        const targets = new Set(selectedIds);
        setStore((prev) => ({
          ...prev,
          recordsByCollection: {
            ...prev.recordsByCollection,
            [colId]: (prev.recordsByCollection[colId] ?? []).filter(
              (item) => !targets.has(item.id)
            ),
          },
        }));
        setSelectedIds(new Set());
        setPendingConfirm(null);
        showToast(`Deleted ${count} records.`, 'Undo', () => {
          setStore((prev) => ({
            ...prev,
            recordsByCollection: {
              ...prev.recordsByCollection,
              [colId]: snapshot,
            },
          }));
          setToast(null);
        });
      },
    });
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAllVisible = () => {
    const totalPages = Math.max(1, Math.ceil(filteredAndSortedRecords.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * PAGE_SIZE;
    const pageRecords = filteredAndSortedRecords.slice(startIdx, startIdx + PAGE_SIZE);
    const allSelected =
      pageRecords.length > 0 && pageRecords.every((r) => selectedIds.has(r.id));

    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const r of pageRecords) {
        if (allSelected) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });
  };

  const handleCreateCollection = (schema: CollectionSchema) => {
    setStore((prev) => ({
      collections: [...prev.collections, schema],
      recordsByCollection: {
        ...prev.recordsByCollection,
        [schema.id]: [],
      },
    }));
    setActiveCollectionId(schema.id);
    setView('records');
    setSearchQuery('');
    setStatusFilter('ALL');
    setSelectedIds(new Set());
    setCollectionModalOpen(false);
    showToast(`Created "${schema.name}" collection.`);
  };

  const handleRequestDeleteCollection = (schema: CollectionSchema) => {
    setPendingConfirm({
      title: `Delete "${schema.name}" collection?`,
      description: 'This removes the custom schema and all records inside it.',
      confirmLabel: 'Delete Collection',
      destructive: true,
      onConfirm: () => {
        setStore((prev) => {
          const nextCollections = prev.collections.filter((c) => c.id !== schema.id);
          const nextRecords = { ...prev.recordsByCollection };
          delete nextRecords[schema.id];
          return {
            collections: nextCollections,
            recordsByCollection: nextRecords,
          };
        });
        if (activeCollectionId === schema.id) {
          const fallback = store.collections.find((c) => c.id !== schema.id);
          if (fallback) setActiveCollectionId(fallback.id);
        }
        setPendingConfirm(null);
        showToast(`Deleted "${schema.name}".`);
      },
    });
  };

  const handleExportCsv = () => {
    const csv = exportToCsv(activeSchema, filteredAndSortedRecords);
    triggerDownload(csv, `${activeSchema.id}.csv`, 'text/csv;charset=utf-8');
    showToast(`Exported ${filteredAndSortedRecords.length} records to CSV.`);
  };

  const handleImportRecords = (records: DataRecord[], mode: 'append' | 'replace') => {
    const colId = activeSchema.id;
    setStore((prev) => ({
      ...prev,
      recordsByCollection: {
        ...prev.recordsByCollection,
        [colId]:
          mode === 'replace'
            ? records
            : [...records, ...(prev.recordsByCollection[colId] ?? [])],
      },
    }));
    setImportModalOpen(false);
    setView('records');
    setPage(1);
    setSelectedIds(new Set());
    showToast(`Imported ${records.length} ${activeSchema.name.toLowerCase()}.`);
  };

  const handleRequestReset = () => {
    setPendingConfirm({
      title: 'Reset to sample data?',
      description: 'All custom collections and local edits will be replaced with the default sample records.',
      confirmLabel: 'Reset Data',
      destructive: true,
      onConfirm: () => {
        const seed = createSeedState();
        setStore(seed);
        setActiveCollectionId(seed.collections[0].id);
        setSearchQuery('');
        setStatusFilter('ALL');
        setSelectedIds(new Set());
        setPage(1);
        setPendingConfirm(null);
        showToast('Workspace reset to sample data.');
      },
    });
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        collections={store.collections}
        countsByCollection={countsByCollection}
        activeCollectionId={activeSchema.id}
        onSelectCollection={handleSelectCollection}
        onNewCollection={() => setCollectionModalOpen(true)}
        onDeleteCollection={handleRequestDeleteCollection}
        onOpenImport={() => setImportModalOpen(true)}
        onRequestReset={handleRequestReset}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
                Collections
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {activeSchema.name}
              </span>
            </nav>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>New {activeSchema.singularName}</span>
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1200px] space-y-6">
            {storageWarning && (
              <div
                role="alert"
                className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800"
              >
                {storageWarning}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {activeSchema.name}
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl">
                {activeSchema.description}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                <span className="tabular-nums font-medium text-slate-700">
                  {activeRecords.length} {activeRecords.length === 1 ? 'record' : 'records'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {activeSchema.fields.length} typed fields
                </span>
                {lastUpdatedIso && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Updated {formatRelativeTime(lastUpdatedIso)}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200">
              <div className="flex items-center gap-6" role="tablist" aria-label="Workspace views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'records'}
                  onClick={() => setView('records')}
                  className={`relative pb-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    view === 'records'
                      ? 'text-slate-900'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Records
                  {view === 'records' && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600" />
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'schema'}
                  onClick={() => setView('schema')}
                  className={`relative pb-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    view === 'schema'
                      ? 'text-slate-900'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  TypeScript Schema
                  {view === 'schema' && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600" />
                  )}
                </button>
              </div>

              {view === 'records' && (
                <div className="pb-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredAndSortedRecords.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              )}
            </div>

            {view === 'records' ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="relative w-full md:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder={`Search ${activeSchema.name.toLowerCase()}...`}
                      aria-label={`Search ${activeSchema.name}`}
                      className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setPage(1);
                        }}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {statusField && statusField.options && statusField.options.length > 0 && (
                    <div className="flex items-center gap-1 overflow-x-auto rounded-md bg-slate-200/70 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter('ALL');
                          setPage(1);
                        }}
                        className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          statusFilter === 'ALL'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        All <span className="ml-1 font-mono tabular-nums text-slate-400">{activeRecords.length}</span>
                      </button>
                      {statusField.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setStatusFilter(opt);
                            setPage(1);
                          }}
                          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            statusFilter === opt
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt}{' '}
                          <span className="ml-1 font-mono tabular-nums text-slate-400">
                            {statusCounts[opt] ?? 0}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <RecordsTable
                  schema={activeSchema}
                  records={filteredAndSortedRecords}
                  totalUnfilteredCount={activeRecords.length}
                  selectedIds={selectedIds}
                  sort={sort}
                  page={page}
                  pageSize={PAGE_SIZE}
                  onSort={handleSort}
                  onToggleSelect={handleToggleSelect}
                  onToggleSelectAllVisible={handleToggleSelectAllVisible}
                  onClearSelection={() => setSelectedIds(new Set())}
                  onEdit={handleOpenEdit}
                  onDuplicate={handleDuplicateRecord}
                  onDelete={handleRequestDeleteRecord}
                  onBulkDelete={handleRequestBulkDelete}
                  onCreateFirst={handleOpenCreate}
                  onClearFilters={() => {
                    setSearchQuery('');
                    setStatusFilter('ALL');
                    setPage(1);
                  }}
                  onPageChange={setPage}
                />
              </div>
            ) : (
              <SchemaCodeView schema={activeSchema} records={activeRecords} />
            )}
          </div>
        </main>
      </div>

      <RecordDrawer
        open={drawerOpen}
        schema={activeSchema}
        record={editingRecord}
        onClose={() => {
          setDrawerOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
        onDelete={handleRequestDeleteRecord}
      />

      <CollectionModal
        open={collectionModalOpen}
        existingIds={store.collections.map((c) => c.id)}
        onClose={() => setCollectionModalOpen(false)}
        onCreate={handleCreateCollection}
      />

      <ImportModal
        open={importModalOpen}
        schema={activeSchema}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportRecords}
      />

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        destructive={pendingConfirm?.destructive}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />

      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-4 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white shadow-lg animate-toast-in"
        >
          <span>{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="font-semibold text-blue-300 hover:text-blue-200 underline underline-offset-2 whitespace-nowrap"
            >
              {toast.undoLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
