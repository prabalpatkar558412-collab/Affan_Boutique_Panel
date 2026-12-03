import test from 'node:test';
import assert from 'node:assert/strict';
import { revenueOf, bestSellers, periodBounds } from '../lib/analytics.ts';
const order = (id, status, payment_status, total_minor, items = []) => ({
  id,
  data: { status, payment_status, total_minor, items },
  created_at: '2026-12-01T23:00:00Z',
  version: 1,
  updated_at: '',
});
test('analytics excludes cancelled, returned and unpaid revenue', () => {
  const orders = [
    order('1', 'delivered', 'paid', 10000, [
      { product_id: 'p', name: 'Product', quantity: 2, line_total_minor: 10000 },
    ]),
    order('2', 'pending', 'unpaid', 9000),
    order('3', 'cancelled', 'paid', 10000),
    order('4', 'returned', 'paid', 5000),
  ];
  assert.equal(revenueOf(orders), 10000);
  assert.equal(bestSellers(orders)[0].data.quantity, 2);
});
test('today boundaries follow Pakistan time, regardless of server timezone', () => {
  const { lower, upper } = periodBounds('1', '', '', new Date('2026-12-01T23:00:00Z'));
  assert.equal(lower.toISOString(), '2026-12-01T19:00:00.000Z');
  assert.equal(upper.toISOString(), '2026-12-01T23:00:00.000Z');
});
