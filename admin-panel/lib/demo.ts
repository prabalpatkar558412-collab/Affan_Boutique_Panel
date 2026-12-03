import type { RecordRow } from './domain';
export function demoEnabled(env: Record<string, string | undefined>) {
  return env.NODE_ENV === 'development' && env.ADMIN_DEMO_MODE === 'true';
}
export function demoRecords(now = new Date()) {
  const row = (id: string, data: Record<string, unknown>, days = 0): RecordRow => ({ id, data, version: 1, created_at: new Date(now.getTime()-days*86400000).toISOString(), updated_at: now.toISOString() });
  const names = ['Embroidered Lawn Suit','Silk Festive Ensemble','Cotton Printed Kurta','Chiffon Dupatta','Linen Co-ord Set','Luxury Jacquard Suit'];
  const categories = ['Unstitched','Formal Wear','Ready to Wear'];
  const products = names.map((name,i) => row(`demo-product-${i}`, { name, category:categories[i%3], price_minor:(4500+i*2100)*100, status:'published', images:[] },40+i));
  const customers = ['Ayesha Khan','Fatima Ahmed','Sara Ali','Zainab Malik','Hira Shah','Maryam Raza'].map((name,i) => row(`demo-customer-${i}`, { name, email:`customer${i+1}@example.com`, address:{city:['Lahore','Karachi','Islamabad'][i%3],country:'Pakistan',street:'Sample address, Model Town'} },i*5+2));
  const orders = Array.from({length:84},(_,i) => {
    const product=products[i%6], quantity=i%3+1, total=Number(product.data.price_minor)*quantity;
    return row(`demo-order-${i}`, { number:`DEMO-${1000+i}`, customer_name:customers[i%6].data.name, status:['pending','confirmed','processing','shipped','delivered','delivered'][i%6], payment_status:i%6===0?'unpaid':'paid', total_minor:total, items:[{product_id:product.id,name:product.data.name,quantity,unit_price_minor:product.data.price_minor,line_total_minor:total}] },i%60);
  });
  const inventory=products.map((p,i)=>row(`demo-stock-${i}`,{product_id:p.id,sku:`AB-DEMO-${i+1}`,stock:[0,3,18,4,36,12][i],threshold:5}));
  const activity=products.map((p,i)=>row(`demo-activity-${i}`,{actor:'Demo administrator',resource:'products',action:`Updated ${p.data.name}`},i));
  return {products,customers,orders,inventory,activity};
}
