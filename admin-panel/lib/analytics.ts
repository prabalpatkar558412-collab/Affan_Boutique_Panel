import type { RecordRow } from './domain';
export function paidOrder(row: RecordRow) {
  return (
    row.data.payment_status === 'paid' &&
    !['cancelled', 'returned'].includes(String(row.data.status))
  );
}
export function revenueOf(rows: RecordRow[]) {
  return rows
    .filter(paidOrder)
    .reduce((total, row) => total + Number(row.data.total_minor || 0), 0);
}
export function bestSellers(rows: RecordRow[]) {
  const totals = new Map<string, { name: string; quantity: number; revenue_minor: number }>();
  for (const row of rows.filter((r) => !['cancelled', 'returned'].includes(String(r.data.status))))
    for (const item of (Array.isArray(row.data.items) ? row.data.items : []) as Record<
      string,
      unknown
    >[]) {
      const id = String(item.product_id || item.productId || item.name);
      const before = totals.get(id) || {
        name: String(item.name || id),
        quantity: 0,
        revenue_minor: 0,
      };
      before.quantity += Number(item.quantity || 0);
      if (paidOrder(row))
        before.revenue_minor += Number(
          item.line_total_minor ??
            item.lineTotalMinor ??
            Number(item.unit_price_minor || 0) * Number(item.quantity || 0),
        );
      totals.set(id, before);
    }
  return [...totals]
    .map(([id, data]) => ({ id, data, version: 1, created_at: '', updated_at: '' }))
    .sort((a, b) => b.data.quantity - a.data.quantity);
}
export function periodBounds(range: string, start: string, end: string, now = new Date()) {
  // Business days use Pakistan Standard Time, independent of the administrator's browser zone.
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const upper = range === 'custom' && end ? new Date(`${end}T23:59:59.999+05:00`) : now;
  const lower =
    range === 'custom'
      ? new Date(`${start || '1970-01-01'}T00:00:00+05:00`)
      : new Date(new Date(`${today}T00:00:00+05:00`).getTime() - (Number(range) - 1) * 86400000);
  return { lower, upper };
}
