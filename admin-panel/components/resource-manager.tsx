'use client';
import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Download, Upload, Trash2, Copy, Printer } from 'lucide-react';
import type { Resource } from '@/lib/resources';
import { type RecordRow, csv, transitions } from '@/lib/domain';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { DataTable, display } from './table';
import { Editor } from './editor';
import { mutate } from '@/services/records';
import { toast } from 'sonner';
import { History } from './history';
export function ResourceManager({
  resource,
  rows,
  connected,
  error,
  count,
}: {
  resource: Resource;
  rows: RecordRow[];
  connected: boolean;
  error?: string;
  count?: number;
}) {
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [open, setOpen] = useState(false),
    [row, setRow] = useState<RecordRow>(),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [selection, setSelection] = useState<RecordRow[]>([]),
    [page, setPage] = useState(0),
    [extra, setExtra] = useState<RecordRow[]>([]);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const frame = requestAnimationFrame(() => {
    if (query.get('create') === '1' && connected && !resource.readOnly) setOpen(true);
    if (query.get('status')) setFilter(query.get('status')!);
    });
    return () => cancelAnimationFrame(frame);
  }, [connected, resource.readOnly]);
  const file = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const itemLabel = ({ admin_users: 'administrator', inventory: 'variant', categories: 'category', coupons: 'discount', homepage: 'section', media: 'image', shipping: 'shipping method', support: 'support ticket' } as Record<string, string>)[resource.key] || resource.title.toLowerCase().replace(/s$/, '');
  const all = [...rows, ...extra];
  const filtered = all.filter(
    (r) =>
      filter === 'all' ||
      r.data.status === filter ||
      (filter === 'low_stock' && Number(r.data.stock) <= Number(r.data.threshold || 5)) ||
      (filter === 'out_of_stock' && Number(r.data.stock) === 0),
  );
  async function act(input: unknown) {
    setBusy(true);
    try {
      await mutate(resource.key, input);
      toast.success('Store updated.');
      setOpen(false);
      setConfirm(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Operation failed');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (resource.key === 'admin_users') {
      toast.error(
        'Deactivate administrator access using Active. Role records cannot be deleted from this screen.',
      );
      setConfirm(false);
      return;
    }
    await act({ action: 'delete', id: row?.id, version: row?.version });
  }
  function exportCsv() {
    const blob = new Blob(
      [csv(all.map((r) => ({ id: r.id, ...r.data, created_at: r.created_at })))],
      { type: 'text/csv;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `affan-${resource.key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const item of Array.from(files)) {
        const form = new FormData();
        form.append('file', item);
        const res = await fetch('/api/media', { method: 'POST', body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        toast.success(`${item.name} uploaded`);
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }
  async function more() {
    setBusy(true);
    try {
      const res = await fetch(`/api/records/${resource.key}?page=${page + 1}`);
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setExtra([...extra, ...result.data]);
      setPage(page + 1);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setBusy(false);
    }
  }
  const canDelete =
    !resource.readOnly &&
    !resource.singleton &&
    !['inventory', 'admin_users'].includes(resource.key);
  return (
    <div>
      <div className="page-title">
        <div>
          <p className="eyebrow">{resource.group.toUpperCase()}</p>
          <h1>{resource.title}</h1>
          <p>{resource.description}</p>
        </div>
        <div className="page-actions">
          {!resource.singleton && (
            <Button variant="outline" onClick={exportCsv} disabled={!connected}>
              <Download size={16} /> Export CSV
            </Button>
          )}
          {resource.key === 'media' ? (
            <Button disabled={!connected || busy} onClick={() => file.current?.click()}>
              <Upload size={16} />
              {busy ? 'Uploading…' : 'Upload images'}
            </Button>
          ) : (
            !resource.readOnly &&
            !resource.singleton && (
              <Button
                disabled={!connected}
                onClick={() => {
                  setRow(undefined);
                  setOpen(true);
                }}
              >
                <Plus size={16} /> Add{' '}
                {itemLabel}
              </Button>
            )
          )}
        </div>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <Button variant="outline" onClick={() => router.refresh()}>
            Retry
          </Button>
        </div>
      )}
      {!connected && (
        <div className="info-banner">
          This page is ready for your store. Connect Supabase in <Link href="/setup">Setup</Link> to
          load and manage real records.
        </div>
      )}
      {resource.singleton ? (
        <section className="panel singleton-panel">
          <Editor resource={resource} row={rows[0]} connected={connected} />
        </section>
      ) : (
        <section className="panel">
          <div className="table-toolbar">
            <div className="table-tabs">
              <strong>All {resource.title.toLowerCase()}</strong>
              <span className="count-pill">{connected ? (count ?? all.length) : '—'}</span>
            </div>
            <div className="table-filters">
              <div className="input-search">
                <Search size={16} />
                <input
                  aria-label={`Search ${resource.title}`}
                  placeholder={`Search ${resource.title.toLowerCase()}…`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {['products', 'orders', 'inventory', 'support'].includes(resource.key) && (
                <select
                  aria-label="Filter records"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {(resource.key === 'inventory'
                    ? ['low_stock', 'out_of_stock']
                    : resource.key === 'orders'
                      ? Object.keys(transitions)
                      : resource.key === 'support'
                        ? ['open', 'in_progress', 'resolved', 'closed']
                        : ['draft', 'published', 'archived']
                  ).map((s) => (
                    <option key={s} value={s}>
                      {s.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          {resource.key === 'media' ? (
            <div
              className="media-drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (connected) void upload(e.dataTransfer.files);
              }}
            >
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                hidden
                onChange={(e) => upload(e.target.files)}
              />
              <div className="upload-intro">
                <span className="upload-icon"><Upload size={24} /></span>
                <h3>Upload your boutique imagery</h3>
                <p>Drag images here. JPEG, PNG and WebP · up to 5 MB each.</p>
                <Button variant="outline" disabled={!connected || busy} onClick={() => file.current?.click()}>{busy ? 'Uploading…' : 'Choose images'}</Button>
              </div>
              <div className="media-grid">
                {all
                  .filter((r) => String(r.data.name).toLowerCase().includes(search.toLowerCase()))
                  .map((r) => (
                    <div key={r.id}>
                      <img src={String(r.data.url)} alt={String(r.data.name)} />
                      <strong>{String(r.data.name)}</strong>
                      <small>{Math.round(Number(r.data.size) / 1024)} KB</small>
                      <Button
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard
                            .writeText(String(r.data.url))
                            .then(() => toast.success('Image URL copied.'))
                            .catch(() => toast.error('Clipboard is unavailable.'));
                        }}
                      >
                        <Copy size={14} /> Copy URL
                      </Button>
                    </div>
                  ))}
              </div>
              <p className="muted">
                Media deletion is restricted until reference-safe storage lifecycle integration is
                configured.
              </p>
            </div>
          ) : (
            <DataTable
              rows={filtered}
              columns={resource.columns}
              search={search}
              selectable={resource.key === 'products'}
              onSelection={setSelection}
              onSelect={(r) => {
                setRow(r);
                setOpen(true);
              }}
              emptyTitle={connected ? `No ${resource.title.toLowerCase()} yet` : `${resource.title} will appear here`}
              emptyText={
                connected
                  ? 'No matching records. Adjust your filters or create your first record.'
                  : 'Connect your store to manage real data. No sample records are shown.'
              }
            />
          )}
          {selection.length > 0 && (
            <div className="bulk-actions">
              <span>{selection.length} selected</span>
              <Button
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  let done = 0;
                  try {
                    for (const r of selection) {
                      await mutate('products', {
                        action: 'save',
                        id: r.id,
                        version: r.version,
                        data: { ...r.data, status: 'archived' },
                      });
                      done++;
                    }
                    toast.success(`${done} products archived.`);
                    setSelection([]);
                    router.refresh();
                  } catch (e) {
                    toast.error(`${done} archived. ${String(e)}`);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Archive selected
              </Button>
            </div>
          )}
          {(count ?? 0) > all.length && (
            <div className="pagination">
              <span>
                {all.length} of {count} loaded · export includes loaded records
              </span>
              <Button variant="outline" disabled={busy} onClick={more}>
                Load more
              </Button>
            </div>
          )}
        </section>
      )}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={
          row
            ? String(row.data.name || row.data.number || resource.title)
            : `New ${itemLabel}`
        }
        description={resource.description}
        wide
      >
        {row && resource.key === 'orders' ? (
          <OrderDetails
            row={row}
            busy={busy}
            onCollect={() => {
              if (
                window.confirm(
                  'Confirm that payment for this delivered COD order has been received?',
                )
              )
                void act({ action: 'collect_cod', id: row.id, version: row.version });
            }}
            onStatus={(s) =>
              act({ action: 'transition', id: row.id, version: row.version, status: s })
            }
          />
        ) : row && resource.key === 'inventory' ? (
          <StockDetails
            row={row}
            busy={busy}
            onAdjust={(delta, reason) =>
              act({ action: 'adjust', id: row.id, version: row.version, delta, reason })
            }
          />
        ) : resource.readOnly && row ? (
          <RecordDetails row={row} />
        ) : (
          <Editor
            key={row?.id || 'new'}
            resource={resource}
            row={row}
            connected={connected}
            onDone={() => setOpen(false)}
          />
        )}
        {row && (
          <div className="record-actions">
            {resource.key === 'products' && (
              <Button
                variant="outline"
                onClick={async () => {
                  const copy = {
                    ...row.data,
                    name: `${row.data.name} (copy)`,
                    slug: `${row.data.slug}-${Date.now()}`,
                    sku: `${row.data.sku}-COPY-${Date.now()}`,
                    status: 'draft',
                  };
                  await act({ action: 'save', data: copy });
                }}
                disabled={busy}
              >
                <Copy size={15} /> Duplicate as draft
              </Button>
            )}
            {canDelete && (
              <Button variant="danger" onClick={() => setConfirm(true)} disabled={busy}>
                <Trash2 size={15} /> Delete record
              </Button>
            )}
          </div>
        )}
      </Dialog>
      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete this record?"
        description="This action cannot be undone. Referenced records are protected by backend checks."
      >
        <div className="confirm-actions">
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Keep record
          </Button>
          <Button variant="danger" onClick={remove} disabled={busy}>
            Delete record
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
function RecordDetails({ row }: { row: RecordRow }) {
  return (
    <dl className="details-list">
      {Object.entries(row.data).map(([key, value]) => (
        <div key={key}>
          <dt>{key.replaceAll('_', ' ')}</dt>
          <dd>{display(key, value)}</dd>
        </div>
      ))}
    </dl>
  );
}
function OrderDetails({
  row,
  busy,
  onStatus,
  onCollect,
}: {
  row: RecordRow;
  busy: boolean;
  onStatus: (s: string) => void;
  onCollect: () => void;
}) {
  return (
    <>
      <div className="invoice-brand">
        <img src="/brand/logo.png" alt="Affan Boutique" />
        <span>ORDER {String(row.data.number || row.id)}</span>
      </div>
      <RecordDetails row={row} />
      <History resource="orders" id={row.id} />
      <div className="form-footer">
        <Button variant="outline" onClick={() => window.print()}>
          <Printer size={16} /> Print invoice
        </Button>
        <div className="status-actions">
          {row.data.status === 'delivered' &&
            row.data.payment_method === 'cod' &&
            row.data.payment_status === 'unpaid' && (
              <Button disabled={busy} onClick={onCollect}>
                Record COD received
              </Button>
            )}
          {transitions[String(row.data.status)]?.map((s) => (
            <Button
              key={s}
              variant={['cancelled', 'returned'].includes(s) ? 'danger' : 'primary'}
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Change order status to ${s}?`)) onStatus(s);
              }}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </Button>
          ))}
        </div>
      </div>
      <p className="muted">
        Status changes lock the order and update stock transactionally. Cancellation and returns
        restore stock once.
      </p>
    </>
  );
}
function StockDetails({
  row,
  busy,
  onAdjust,
}: {
  row: RecordRow;
  busy: boolean;
  onAdjust: (d: number, r: string) => void;
}) {
  const [delta, setDelta] = useState(0),
    [reason, setReason] = useState('');
  return (
    <>
      <RecordDetails row={row} />
      <History resource="inventory" id={row.id} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAdjust(delta, reason);
        }}
        className="stock-form"
      >
        <label>
          Adjustment (+ received / − removed)
          <input
            required
            type="number"
            step="1"
            value={delta}
            onChange={(e) => setDelta(Number(e.target.value))}
          />
        </label>
        <label>
          Reason
          <input
            required
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || !delta || !reason.trim() || Number(row.data.stock) + delta < 0}>
          Record stock adjustment
        </Button>
        <p className="muted">
          New stock: {Number(row.data.stock) + delta}. Negative inventory is rejected by the
          database.
        </p>
      </form>
    </>
  );
}
