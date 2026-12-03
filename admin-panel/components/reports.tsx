'use client';
import { useMemo, useState } from 'react';
import { Download, Printer, FileChartColumn } from 'lucide-react';
import { type RecordRow, money, csv } from '@/lib/domain';
import { DataTable } from './table';
import { Button } from './ui/button';
export function Reports({
  connected,
  orders,
  analytics,
  error,
}: {
  connected: boolean;
  orders: RecordRow[];
  analytics: boolean;
  error?: string;
}) {
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [type, setType] = useState('orders');
  const selected = useMemo(
    () =>
      orders.filter(
        (o) =>
          (!from || o.created_at.slice(0, 10) >= from) && (!to || o.created_at.slice(0, 10) <= to),
      ),
    [orders, from, to],
  );
  const paid = selected.filter(
    (o) =>
      o.data.payment_status === 'paid' &&
      !['cancelled', 'returned'].includes(String(o.data.status)),
  );
  const total = paid.reduce((s, o) => s + Number(o.data.total_minor || 0), 0);
  const rows =
    type === 'orders'
      ? selected
      : Object.entries(
          paid.reduce(
            (a, o) => {
              const key =
                type === 'daily'
                  ? o.created_at.slice(0, 10)
                  : type === 'monthly'
                    ? o.created_at.slice(0, 7)
                    : String(o.data.customer_name || 'Unknown customer');
              if (!a[key]) a[key] = { orders: 0, revenue_minor: 0 };
              a[key].orders++;
              a[key].revenue_minor += Number(o.data.total_minor || 0);
              return a;
            },
            {} as Record<string, { orders: number; revenue_minor: number }>,
          ),
        ).map(([name, d]) => ({
          id: name,
          data: { name, ...d },
          version: 1,
          created_at: '',
          updated_at: '',
        }));
  async function download(excel = false) {
    const data = rows.map((r) => ({ id: r.id, ...r.data }));
    let blob: Blob;
    if (excel) {
      const ExcelJS = await import('exceljs');
      const book = new ExcelJS.Workbook();
      const sheet = book.addWorksheet('Affan report');
      const keys = [...new Set(data.flatMap(Object.keys))];
      sheet.columns = keys.map((k) => ({ header: k, key: k, width: 24 }));
      data.forEach((r) =>
        sheet.addRow(
          Object.fromEntries(
            Object.entries(r).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : v]),
          ),
        ),
      );
      sheet.getRow(1).font = { bold: true };
      blob = new Blob([await book.xlsx.writeBuffer()], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    } else blob = new Blob([csv(data)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `affan-${type}.${excel ? 'xlsx' : 'csv'}`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <div className="page-title">
        <div>
          <p className="eyebrow">A CLEARER PERSPECTIVE</p>
          <h1>{analytics ? 'Analytics' : 'Reports'}</h1>
          <p>Verified revenue. Useful insights. Considered decisions.</p>
        </div>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer size={16} /> Print report
        </Button>
      </div>
      {error && (
        <div role="alert" className="error-banner">
          {error}
        </div>
      )}
      <div className="stat-grid">
        <div className="stat-card">
          <p>Net paid revenue</p>
          <strong className="stat-value">{connected ? money(total) : '—'}</strong>
        </div>
        <div className="stat-card">
          <p>Average paid order</p>
          <strong className="stat-value">
            {connected ? money(paid.length ? Math.round(total / paid.length) : 0) : '—'}
          </strong>
        </div>
        <div className="stat-card">
          <p>Orders in period</p>
          <strong className="stat-value">{connected ? selected.length : '—'}</strong>
        </div>
        <div className="stat-card">
          <p>Verified paid orders</p>
          <strong className="stat-value">{connected ? paid.length : '—'}</strong>
        </div>
      </div>
      <section className="panel">
        <div className="report-controls">
          <label>
            Report
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="orders">Order records</option>
              <option value="daily">Daily sales</option>
              <option value="monthly">Monthly revenue</option>
              <option value="customers">Customer spending</option>
            </select>
          </label>
          <label>
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <Button variant="outline" disabled={!connected} onClick={() => download()}>
            <Download size={15} /> CSV
          </Button>
          <Button disabled={!connected} onClick={() => download(true)}>
            <FileChartColumn size={15} /> Excel
          </Button>
        </div>
        <DataTable
          rows={rows}
          columns={
            type === 'orders'
              ? ['number', 'customer_name', 'total_minor', 'status', 'payment_status']
              : ['name', 'orders', 'revenue_minor']
          }
          emptyTitle="A clearer picture starts with real data"
          emptyText="Reports use verified orders from your connected database."
        />
      </section>
      <p className="muted">
        Revenue excludes unpaid, cancelled and returned orders. All accessible order records are
        loaded with explicit pagination. Refund reconciliation requires a configured payment
        workflow.
      </p>
    </>
  );
}
