'use client';
import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, ArrowUpRight, Inbox, ChevronLeft, ChevronRight, ImageIcon } from 'lucide-react';
import { money, type RecordRow } from '@/lib/domain';
export function display(key: string, value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (key.endsWith('_minor')) return money(value);
  if (typeof value === 'boolean') return value ? 'Active' : 'Inactive';
  if (key === 'created_at') return new Date(String(value)).toLocaleString('en-PK');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
export function DataTable({
  rows,
  columns,
  onSelect,
  emptyTitle = 'Nothing here just yet',
  emptyText = 'Your records will appear here.',
  search = '',
  selectable = false,
  onSelection,
}: {
  rows: RecordRow[];
  columns: string[];
  onSelect?: (row: RecordRow) => void;
  emptyTitle?: string;
  emptyText?: string;
  search?: string;
  selectable?: boolean;
  onSelection?: (rows: RecordRow[]) => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const data = useMemo(
    () => rows.filter((r) => JSON.stringify(r.data).toLowerCase().includes(search.toLowerCase())),
    [rows, search],
  );
  const defs = useMemo<ColumnDef<RecordRow>[]>(
    () =>
      columns.map((key) => ({
        id: key,
        accessorFn: (r) => r.data[key] ?? (r as unknown as Record<string, unknown>)[key],
        header: () => key.replaceAll('_', ' ').replace(/ minor$/, ' (PKR)'),
        cell: (info) =>
          ['status', 'payment_status', 'active'].includes(key) ? (
            <span className={`badge ${String(info.getValue()).toLowerCase()}`}>
              {display(key, info.getValue())}
            </span>
          ) : key === 'name' && ('images' in info.row.original.data || 'image' in info.row.original.data) ? (
            <div className="table-product">
              {(() => {
                const value = info.row.original.data.image || (Array.isArray(info.row.original.data.images) ? info.row.original.data.images[0] : undefined);
                return typeof value === 'string' && /^https?:\/\//.test(value) ? <img src={value} alt="" width={36} height={44} loading="lazy" /> : <span className="product-placeholder"><ImageIcon size={18} /></span>;
              })()}
              <span>{display(key, info.getValue())}</span>
            </div>
          ) : (
            display(key, info.getValue())
          ),
      })),
    [columns],
  );
  // React Compiler is disabled; TanStack intentionally returns an imperative table API.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns: defs,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
    getRowId: row => row.id,
  });
  if (!data.length)
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <Inbox size={25} />
        </div>
        <h3>{search ? 'No matching records' : emptyTitle}</h3>
        <p>{search ? 'Try another search or clear your filters to see more records.' : emptyText}</p>
      </div>
    );
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {selectable && <th><input type="checkbox" aria-label="Select all records on this page" checked={table.getRowModel().rows.length > 0 && table.getRowModel().rows.every(row => selected.includes(row.original.id))} onChange={event => {
                  const pageIds = table.getRowModel().rows.map(row => row.original.id);
                  const ids = event.target.checked ? [...new Set([...selected, ...pageIds])] : selected.filter(id => !pageIds.includes(id));
                  setSelected(ids);
                  onSelection?.(data.filter(row => ids.includes(row.id)));
                }}/></th>}
                {g.headers.map((h) => (
                  <th key={h.id} aria-sort={h.column.getIsSorted() === 'asc' ? 'ascending' : h.column.getIsSorted() === 'desc' ? 'descending' : 'none'}>
                    <button onClick={h.column.getToggleSortingHandler()}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      <ArrowUpDown size={12} />
                    </button>
                  </th>
                ))}
                {onSelect && <th>Details</th>}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} data-selected={selected.includes(row.original.id)}>
                {selectable && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.original.data.name || row.original.id}`}
                      checked={selected.includes(row.original.id)}
                      onChange={(e) => {
                        const ids = e.target.checked
                          ? [...selected, row.original.id]
                          : selected.filter((i) => i !== row.original.id);
                        setSelected(ids);
                        onSelection?.(data.filter((r) => ids.includes(r.id)));
                      }}
                    />
                  </td>
                )}
                {row.getVisibleCells().map((c) => (
                  <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                ))}
                {onSelect && (
                  <td>
                    <button className="text-link row-action" aria-label={`View details for ${row.original.data.name || row.original.data.number || row.original.id}`} onClick={() => onSelect(row.original)}>
                      Details <ArrowUpRight size={15} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.length > 10 && (
        <div className="pagination">
          <span>
            {data.length} records · Page {table.getState().pagination.pageIndex + 1} of{' '}
            {table.getPageCount()}
          </span>
          <button
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
            aria-label="Previous page"
          >
            <ChevronLeft size={17} />
          </button>
          <button
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            aria-label="Next page"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </>
  );
}
