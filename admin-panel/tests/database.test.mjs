import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
test('migration, row security, audit, concurrency and stock restoration in PostgreSQL', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid,bucket_id text);alter table storage.objects enable row level security;
 `);
    await db.exec(
      await readFile(new URL('../supabase/migrations/001_admin.sql', import.meta.url), 'utf8'),
    );
    const admin = '00000000-0000-4000-8000-000000000001',
      content = '00000000-0000-4000-8000-000000000002',
      customer = '00000000-0000-4000-8000-000000000003';
    await db.exec(
      `insert into auth.users values('${admin}'),('${content}'),('${customer}');insert into admin_users(id,name,role) values('${admin}','Owner','super_admin'),('${content}','Editor','content_manager');`,
    );
    await db.exec(`set role authenticated;set request.jwt.claim.sub='${customer}';`);
    assert.equal((await db.query('select * from products')).rows.length, 0);
    await assert.rejects(() =>
      db.exec(
        `insert into products(data) values(' {"name":"Forbidden","sku":"BAD","price_minor":100,"status":"published"}');`,
      ),
    );
    await db.exec(`set request.jwt.claim.sub='${admin}';`);
    const cat = (
      await db.query(
        `insert into categories(data) values(' {"name":"Formal","slug":"formal","active":true}') returning id`,
      )
    ).rows[0].id;
    const product = (
      await db.query(`insert into products(data) values($1) returning id`, [
        JSON.stringify({
          name: 'Test ensemble',
          sku: 'TEST',
          slug: 'test',
          price_minor: 100000,
          category: cat,
          status: 'draft',
        }),
      ])
    ).rows[0].id;
    const variant = (
      await db.query(`insert into inventory(data) values($1) returning id`, [
        JSON.stringify({
          product_id: product,
          sku: 'TEST-S',
          size: 'S',
          colour: 'Gold',
          stock: 10,
        }),
      ])
    ).rows[0].id;
    await db.query('select adjust_stock($1,-3,$2,1)', [variant, 'Stock correction']);
    assert.equal(
      (await db.query('select data from inventory where id=$1', [variant])).rows[0].data.stock,
      7,
    );
    await assert.rejects(() =>
      db.query('select adjust_stock($1,-3,$2,1)', [variant, 'Stale request']),
    );
    await assert.rejects(() =>
      db.query('select adjust_stock($1,-20,$2,2)', [variant, 'Cannot go negative']),
    );
    await db.exec(`set request.jwt.claim.sub='${content}';`);
    await assert.rejects(() =>
      db.query('select adjust_stock($1,1,$2,2)', [variant, 'Unauthorized']),
    );
    assert.equal((await db.query('select * from orders')).rows.length, 0);
    await db.exec('reset role');
    const order = (
      await db.query('insert into orders(data) values($1) returning id', [
        JSON.stringify({
          status: 'pending',
          stock_reserved: true,
          items: [{ product_id: product, variant_id: variant, quantity: 3 }],
        }),
      ])
    ).rows[0].id;
    await db.exec(`set role authenticated;set request.jwt.claim.sub='${admin}';`);
    await assert.rejects(() => db.query('select transition_order($1,$2,1)', [order, 'delivered']));
    await db.query('select transition_order($1,$2,1)', [order, 'cancelled']);
    assert.equal(
      (await db.query('select data from inventory where id=$1', [variant])).rows[0].data.stock,
      10,
    );
    await assert.rejects(() => db.query('select transition_order($1,$2,1)', [order, 'cancelled']));
    assert.equal(
      (await db.query('select data from inventory where id=$1', [variant])).rows[0].data.stock,
      10,
    );
    await assert.rejects(() => db.query('delete from products where id=$1', [product]));
    await assert.rejects(() => db.exec(`update admin_users set active=false where id='${admin}'`));
    assert.ok((await db.query('select * from activity')).rows.length >= 6);
    assert.equal((await db.query('select * from stock_adjustments')).rows.length, 2);
    await db.exec(`set request.jwt.claim.sub='${customer}';`);
    assert.equal((await db.query('select * from activity')).rows.length, 0);
    assert.equal((await db.query('select * from inventory')).rows.length, 0);
    await db.exec('reset role');
    await db.exec(
      await readFile(new URL('../supabase/migrations/002_storefront.sql', import.meta.url), 'utf8'),
    );
    await db.query(
      "update products set data=jsonb_set(data,'{status}','\"published\"'),version=version+1 where id=$1",
      [product],
    );
    await db.query('insert into shipping(data) values($1)', [
      JSON.stringify({
        name: 'Lahore',
        city: 'Lahore',
        charge_minor: 25000,
        cod: true,
        active: true,
      }),
    ]);
    await db.exec(`set role authenticated;set request.jwt.claim.sub='${customer}';`);
    const catalogue = (await db.query('select storefront_catalog() catalogue')).rows[0].catalogue;
    assert.equal(catalogue.length, 1);
    assert.equal(catalogue[0].variants[0].stock, 10);
    const request = {
      checkoutId: 'live-checkout-1',
      method: 'cod',
      currency: 'PKR',
      contact: { name: 'Test Customer', email: 'test@example.com', phone: '+923001234567' },
      deliveryAddress: {
        country: 'PK',
        city: 'Lahore',
        province: 'Punjab',
        addressLine1: 'Test address 123',
      },
      items: [{ productId: product, size: 'S', colour: 'Gold', quantity: 2 }],
    };
    const quote=(await db.query('select quote_checkout($1) quote',[JSON.stringify(request)])).rows[0].quote;
    assert.equal(quote.totalMinor,225000);
    assert.equal((await db.query('select * from orders')).rows.length,0);
    assert.equal((await db.query('select storefront_catalog() catalogue')).rows[0].catalogue[0].variants[0].stock,10);
    const receipt = (await db.query('select create_checkout($1) result', [JSON.stringify(request)]))
      .rows[0].result;
    assert.equal(receipt.receipt.amountMinor, 225000);
    assert.equal(receipt.receipt.paymentStatus, 'unpaid');
    const retry = (await db.query('select create_checkout($1) result', [JSON.stringify(request)]))
      .rows[0].result;
    assert.equal(retry.receipt.orderId, receipt.receipt.orderId);
    assert.equal(
      (await db.query('select storefront_catalog() catalogue')).rows[0].catalogue[0].variants[0]
        .stock,
      8,
    );
    await assert.rejects(() =>
      db.query('select create_checkout($1)', [
        JSON.stringify({ ...request, items: [{ ...request.items[0], quantity: 5 }] }),
      ]),
    );
    await assert.rejects(() =>
      db.query('select create_checkout($1)', [
        JSON.stringify({
          ...request,
          checkoutId: 'oversell',
          items: [{ ...request.items[0], quantity: 100 }],
        }),
      ]),
    );
    assert.equal((await db.query('select * from orders')).rows.length, 1);
    const version = (
      await db.query('select version,updated_at from orders where id=$1', [receipt.receipt.orderId])
    ).rows[0];
    await db.query('select customer_cancel_order($1,$2)', [
      receipt.receipt.orderId,
      version.updated_at,
    ]);
    await db.query('select customer_cancel_order($1,$2)', [
      receipt.receipt.orderId,
      version.updated_at,
    ]);
    assert.equal(
      (await db.query('select storefront_catalog() catalogue')).rows[0].catalogue[0].variants[0]
        .stock,
      10,
    );
    await assert.rejects(() =>
      db.query('select create_checkout($1)', [
        JSON.stringify({ ...request, checkoutId: 'bad-total', expectedTotalMinor: 1 }),
      ]),
    );
    await db.exec(`set request.jwt.claim.sub='${admin}';`);
    const newCategory = (
      await db.query('insert into categories(data) values($1) returning id', [
        JSON.stringify({ name: 'Luxury', slug: 'luxury', active: true }),
      ])
    ).rows[0].id;
    await db.query('update categories set data=$1,version=version+1 where id=$2', [
      JSON.stringify({ name: 'Luxury Edit', slug: 'luxury', active: false }),
      newCategory,
    ]);
    await db.query('delete from categories where id=$1', [newCategory]);
    await db.query('insert into hero_banners(data) values($1)', [
      JSON.stringify({
        name: 'Winter',
        heading: 'Winter collection',
        status: 'draft',
        image: 'https://example.com/winter.jpg',
      }),
    ]);
    assert.equal(
      (await db.query('select storefront_content() content')).rows[0].content.hero.length,
      0,
    );
    await db.query(
      "update hero_banners set data=jsonb_set(data,'{status}','\"published\"'),version=version+1",
    );
    assert.equal(
      (await db.query('select storefront_content() content')).rows[0].content.hero[0].heading,
      'Winter collection',
    );
    await db.query('insert into coupons(data) values($1)', [
      JSON.stringify({ code: 'TEN', type: 'percentage', value: 10, active: true, usage_limit: 1 }),
    ]);
    await db.exec(`set request.jwt.claim.sub='${customer}';`);
    const discounted = (
      await db.query('select create_checkout($1) result', [
        JSON.stringify({
          ...request,
          checkoutId: 'coupon-order',
          couponCode: 'TEN',
          expectedTotalMinor: 205000,
        }),
      ])
    ).rows[0].result;
    assert.equal(discounted.receipt.amountMinor, 205000);
    await assert.rejects(() =>
      db.query('select create_checkout($1)', [
        JSON.stringify({ ...request, checkoutId: 'coupon-again', couponCode: 'TEN' }),
      ]),
    );
    await db.exec(`set request.jwt.claim.sub='${admin}';`);
    let nextVersion = 1;
    for (const next of ['confirmed', 'processing', 'packed', 'shipped', 'delivered'])
      await db.query('select transition_order($1,$2,$3)', [
        discounted.receipt.orderId,
        next,
        nextVersion++,
      ]);
    await db.query('select record_cod_received($1,$2)', [discounted.receipt.orderId, nextVersion]);
    assert.equal(
      (await db.query('select data from orders where id=$1', [discounted.receipt.orderId])).rows[0]
        .data.payment_status,
      'paid',
    );
    await assert.rejects(() =>
      db.query('select record_cod_received($1,$2)', [discounted.receipt.orderId, nextVersion]),
    );
    await db.exec(`set request.jwt.claim.sub='${content}';`);
    assert.equal((await db.query('select * from orders')).rows.length, 0);
  } finally {
    await db.close();
  }
});
