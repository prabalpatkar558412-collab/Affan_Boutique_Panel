import test from 'node:test';
import assert from 'node:assert/strict';
import { demoEnabled, demoRecords } from '../lib/demo.ts';
test('demo is opt-in and unavailable in production or test', () => {
  assert.equal(demoEnabled({NODE_ENV:'production',ADMIN_DEMO_MODE:'true'}),false);
  assert.equal(demoEnabled({NODE_ENV:'test',ADMIN_DEMO_MODE:'true'}),false);
  assert.equal(demoEnabled({NODE_ENV:'development'}),false);
  assert.equal(demoEnabled({NODE_ENV:'development',ADMIN_DEMO_MODE:'true'}),true);
});
test('demo orders reference isolated products and calculated item totals', () => {
  const data=demoRecords(new Date('2026-12-03T12:00:00Z'));
  assert.ok(data.orders.length>0);
  for(const order of data.orders){
    assert.ok(order.id.startsWith('demo-'));
    assert.equal(order.data.total_minor,order.data.items.reduce((sum,item)=>sum+item.unit_price_minor*item.quantity,0));
    assert.ok(data.products.some(p=>p.id===order.data.items[0].product_id));
  }
  const second=demoRecords(new Date('2026-12-03T12:00:00Z'));
  data.products[0].data.name='changed';
  assert.notEqual(second.products[0].data.name,'changed');
});
