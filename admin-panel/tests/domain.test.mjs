import test from 'node:test';
import assert from 'node:assert/strict';
import { allowed, canTransition, csv } from '../lib/domain.ts';
import { schemaFor } from '../lib/validation.ts';
import { resources, getResource } from '../lib/resources.ts';
test('customer and content roles cannot access customer or financial records', () => {
  assert.equal(allowed('content_manager', 'orders'), false);
  assert.equal(allowed('product_manager', 'customers'), false);
  assert.equal(allowed('support_manager', 'payments'), false);
  assert.equal(allowed('inventory_manager', 'admin_users'), false);
  for (const r of resources) assert.equal(allowed('super_admin', r.key), true);
});
test('terminal orders cannot be cancelled or returned twice', () => {
  assert.equal(canTransition('pending', 'confirmed'), true);
  assert.equal(canTransition('pending', 'delivered'), false);
  assert.equal(canTransition('delivered', 'cancelled'), false);
  assert.equal(canTransition('cancelled', 'confirmed'), false);
  assert.equal(canTransition('returned', 'returned'), false);
});
test('export neutralizes spreadsheet formulas and escapes embedded quotes', () => {
  const result = csv([{ name: '=HYPERLINK("https://evil.example")', notes: 'line\nnext' }]);
  assert.ok(result.includes("'=HYPERLINK"));
  assert.ok(result.includes('""https://evil.example""'));
  assert.ok(result.includes('"line\nnext"'));
});
test('product rejects discount above price and unknown fields', () => {
  const product = {
    name: 'Ensemble',
    sku: 'AB-1',
    slug: 'ensemble',
    category: 'category',
    price_minor: 100000,
    sale_price_minor: 200000,
    status: 'published',
  };
  assert.equal(schemaFor(getResource('products')).safeParse(product).success, false);
  product.sale_price_minor = 90000;
  assert.equal(schemaFor(getResource('products')).safeParse(product).success, true);
  assert.equal(
    schemaFor(getResource('products')).safeParse({ ...product, admin: true }).success,
    false,
  );
});
test('coupons reject impossible discounts and invalid date windows', () => {
  const schema = schemaFor(getResource('coupons'));
  assert.equal(schema.safeParse({ code: 'ABC', type: 'percentage', value: 101 }).success, false);
  assert.equal(
    schema.safeParse({
      code: 'ABC',
      type: 'percentage',
      value: 10,
      starts_at: '2027-01-02',
      expires_at: '2027-01-01',
    }).success,
    false,
  );
});
test('animation configuration rejects executable destinations and out-of-range timing', () => {
  const schema = schemaFor(getResource('hero_banners'));
  assert.equal(schema.safeParse({ name: 'Hero', heading: 'Heading', duration: 99 }).success, false);
  assert.equal(
    schema.safeParse({ name: 'Hero', heading: 'Heading', destination: 'javascript:alert(1)' })
      .success,
    false,
  );
  assert.equal(
    schema.safeParse({
      name: 'Hero',
      heading: 'Heading',
      destination: '/shop?collection=luxury',
      duration: 2,
      status: 'draft',
    }).success,
    true,
  );
});
