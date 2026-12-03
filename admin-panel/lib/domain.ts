export const roles = [
  'super_admin',
  'product_manager',
  'order_manager',
  'content_manager',
  'inventory_manager',
  'support_manager',
] as const;
export type Role = (typeof roles)[number];
export type RecordRow = {
  id: string;
  data: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
};
export const permissions: Record<string, readonly Role[]> = {
  products: ['product_manager'],
  categories: ['product_manager'],
  collections: ['product_manager'],
  inventory: ['inventory_manager', 'product_manager'],
  orders: ['order_manager'],
  customers: ['order_manager', 'support_manager'],
  coupons: ['product_manager'],
  homepage: ['content_manager'],
  hero_banners: ['content_manager'],
  promotional_banners: ['content_manager'],
  splash: ['content_manager'],
  announcements: ['content_manager'],
  media: ['content_manager', 'product_manager'],
  payments: ['order_manager'],
  shipping: ['order_manager'],
  support: ['support_manager'],
  settings: [],
  admin_users: [],
  activity: [],
};
export function allowed(role: Role, resource: string) {
  return role === 'super_admin' || (permissions[resource]?.includes(role) ?? false);
}
export const transitions: Record<string, readonly string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};
export function canTransition(from: string, to: string) {
  return transitions[from]?.includes(to) ?? false;
}
export const money = (minor: unknown) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100);
export function csv(rows: Record<string, unknown>[]) {
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const escape = (v: unknown) => {
    let s = typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    '\uFEFF' +
    [keys.map(escape).join(','), ...rows.map((r) => keys.map((k) => escape(r[k])).join(','))].join(
      '\r\n',
    )
  );
}
