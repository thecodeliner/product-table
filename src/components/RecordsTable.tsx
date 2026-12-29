import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { CollectionSchema, DataRecord, FieldDefinition, SortConfig } from '../types/crud';
import { formatCurrency, formatDate, formatRelativeTime, getStatusTextColor } from '../lib/storage';

interface RecordsTableProps {
  schema: CollectionSchema;
  records: DataRecord[];
  totalUnfilteredCount: number;
  selectedIds: Set<string>;
  sort: SortConfig;
  page: number;
  pageSize: number;
  onSort: (key: string) => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAllVisible: () => void;
  onClearSelection: () => void;
  onEdit: (record: DataRecord) => void;
  onDuplicate: (record: DataRecord) => void;
  onDelete: (record: DataRecord) => void;
  onBulkDelete: () => void;
  onCreateFirst: () => void;
  onClearFilters: () => void;
  onPageChange: (nextPage: number) => void;
}

function renderCellValue(field: FieldDefinition, record: DataRecord) {
  const value = record[field.key];

  if (field.type === 'boolean') {
    return (
      <span className={value ? 'text-slate-900 font-medium' : 'text-slate-400'}>
        {value ? 'Yes' : 'No'}
      </span>
    );
  }

  if (value === null || value === undefined || value === '') {
    return <span className="text-slate-400">—</span>;
  }

  if (field.type === 'currency') {
    return (
      <span className="font-mono tabular-nums text-slate-900">
        {formatCurrency(value)}
      </span>
    );
  }

  if (field.type === 'number') {
    return (
      <span className="font-mono tabular-nums text-slate-900">
        {Number(value).toLocaleString('en-US')}
      </span>
    );
  }

  if (field.type === 'date') {
    return (
      <span className="font-mono text-xs tabular-nums text-slate-600">
        {formatDate(value)}
      </span>
    );
  }

  if (field.isStatus || field.key === 'status') {
    const label = String(value);
    return (
      <span className={`font-medium ${getStatusTextColor(label)}`}>
        {label}
      </span>
    );
  }

  if (field.key === 'sku' || field.key === 'id') {
    return (
      <span className="font-mono text-xs text-slate-600 tabular-nums">
        {String(value)}
      </span>
    );
  }

  return <span className="text-slate-700">{String(value)}</span>;
}

export function RecordsTable({
  schema,
  records,
  totalUnfilteredCount,
  selectedIds,
  sort,
  page,
  pageSize,
  onSort,
  onToggleSelect,
  onToggleSelectAllVisible,
  onClearSelection,
  onEdit,
  onDuplicate,
  onDelete,
  onBulkDelete,
  onCreateFirst,
  onClearFilters,
  onPageChange,
}: RecordsTableProps) {
  const visibleFields = schema.fields.filter((f) => f.showInTable !== false).slice(0, 6);
  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRecords = records.slice(startIdx, startIdx + pageSize);

  const allVisibleSelected =
    pageRecords.length > 0 && pageRecords.every((r) => selectedIds.has(r.id));
  const someVisibleSelected =
    pageRecords.some((r) => selectedIds.has(r.id)) && !allVisibleSelected;

  if (totalUnfilteredCount === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-6 py-16 text-center">
        <h3 className="text-base font-semibold text-slate-900">
          No {schema.name.toLowerCase()} yet
        </h3>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          Create your first {schema.singularName.toLowerCase()} record to populate this collection and generate matching TypeScript code.
        </p>
        <button
          type="button"
          onClick={onCreateFirst}
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New {schema.singularName}</span>
        </button>
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-6 py-14 text-center">
        <h3 className="text-base font-semibold text-slate-900">
          No matching records
        </h3>
        <p className="mt-1.5 text-sm text-slate-500">
          Try a different search query or switch the status filter back to all records.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          Clear Filters
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5">
          <div className="flex items-center gap-3 text-sm text-slate-800">
            <span className="font-medium tabular-nums">
              {selectedIds.size} selected
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-slate-600 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap"
            >
              Clear selection
            </button>
          </div>
          <button
            type="button"
            onClick={onBulkDelete}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Selected</span>
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className="w-11 px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someVisibleSelected;
                    }}
                    onChange={onToggleSelectAllVisible}
                    aria-label="Select all visible records"
                    className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                  />
                </th>
                {visibleFields.map((field) => {
                  const isNumeric = field.type === 'number' || field.type === 'currency';
                  const isSorted = sort.key === field.key;
                  return (
                    <th
                      key={field.key}
                      className={`px-3 py-2.5 text-xs font-semibold text-slate-600 whitespace-nowrap ${
                        isNumeric ? 'text-right' : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSort(field.key)}
                        className={`inline-flex items-center gap-1 hover:text-slate-900 transition-colors ${
                          isNumeric ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{field.label}</span>
                        {isSorted ? (
                          sort.direction === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-slate-900" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-slate-900" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-slate-300" />
                        )}
                      </button>
                    </th>
                  );
                })}
                <th className="px-3 py-2.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('updatedAt')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
                  >
                    <span>Updated</span>
                    {sort.key === 'updatedAt' ? (
                      sort.direction === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-slate-900" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-slate-900" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 text-slate-300" />
                    )}
                  </button>
                </th>
                <th className="w-28 px-4 py-2.5 text-right text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRecords.map((record) => {
                const isSelected = selectedIds.has(record.id);
                return (
                  <tr
                    key={record.id}
                    onClick={() => onEdit(record)}
                    className={`h-11 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td
                      className="px-4 py-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(record.id)}
                        aria-label={`Select ${String(record[schema.primaryField] ?? record.id)}`}
                        className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                      />
                    </td>
                    {visibleFields.map((field) => {
                      const isNumeric = field.type === 'number' || field.type === 'currency';
                      const isPrimary = field.key === schema.primaryField;
                      return (
                        <td
                          key={field.key}
                          className={`px-3 py-2.5 max-w-[260px] truncate ${
                            isNumeric ? 'text-right' : 'text-left'
                          } ${isPrimary ? 'font-medium text-slate-900' : ''}`}
                        >
                          {isPrimary ? (
                            <span className="text-slate-900">
                              {String(record[field.key] ?? 'Untitled')}
                            </span>
                          ) : (
                            renderCellValue(field, record)
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatRelativeTime(record.updatedAt)}
                    </td>
                    <td
                      className="px-4 py-2 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEdit(record)}
                          title="Edit record"
                          aria-label={`Edit ${String(record[schema.primaryField] ?? record.id)}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(record)}
                          title="Duplicate record"
                          aria-label={`Duplicate ${String(record[schema.primaryField] ?? record.id)}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(record)}
                          title="Delete record"
                          aria-label={`Delete ${String(record[schema.primaryField] ?? record.id)}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
          <div className="tabular-nums">
            Showing {startIdx + 1}–{Math.min(startIdx + pageSize, records.length)} of{' '}
            {records.length}
            {records.length !== totalUnfilteredCount && (
              <span className="text-slate-400"> (filtered from {totalUnfilteredCount})</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPageChange(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Previous page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono tabular-nums text-slate-700">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="Next page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
