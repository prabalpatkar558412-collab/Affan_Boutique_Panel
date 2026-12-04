'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useEffect, useRef, useTransition } from 'react';
import { motion, useReducedMotion, animate } from 'motion/react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  CalendarDays,
  ChevronDown,
  Download,
  ShoppingBag,
  Users,
  Package,
  Wallet,
  MoveUpRight,
  Plus,
  ArrowUpRight,
  Clock,
  CheckCheck,
  Info, TicketPercent, Image as ImageIcon, FileChartColumn, Warehouse, Activity, BarChart3,
  Database, KeyRound, RefreshCw, ShieldCheck, TriangleAlert, TrendingUp, TrendingDown,
} from 'lucide-react';
import type { RecordRow } from '@/lib/domain';
import { money, csv } from '@/lib/domain';
import { Button } from './ui/button';
import { DataTable } from './table';
import { periodBounds, revenueOf, bestSellers } from '@/lib/analytics';
export function Dashboard({
  orders,
  products,
  customers,
  inventory,
  activity,
  connected,
  error,
  access,
  demo = false,
  refreshedAt,
}: {
  orders: RecordRow[];
  products: RecordRow[];
  customers: RecordRow[];
  inventory: RecordRow[];
  activity: RecordRow[];
  connected: boolean;
  demo?: boolean;
  refreshedAt?: string;
  error?: string;
  access: string[];
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const refreshLock = useRef(false);
  useEffect(() => { if (!refreshing) refreshLock.current = false; }, [refreshing]);
  function refresh() { if (refreshLock.current) return; refreshLock.current = true; startRefresh(() => router.refresh()); }
  const reduced = useReducedMotion();
  const [granularity, setGranularity] = useState('daily');
  const [range, setRange] = useState('30'),
    [start, setStart] = useState(''),
    [end, setEnd] = useState('');
  const filtered = useMemo(() => {
    const now = new Date();
    const { lower, upper } = periodBounds(range, start, end, now);
    return orders.filter((o) => new Date(o.created_at) >= lower && new Date(o.created_at) <= upper);
  }, [orders, range, start, end]);
  const paid = filtered.filter(
    (o) =>
      o.data.payment_status === 'paid' &&
      !['cancelled', 'returned'].includes(String(o.data.status)),
  );
  const revenue = paid.reduce((s, o) => s + Number(o.data.total_minor || 0), 0);
  const bounds = periodBounds(range, start, end);
  const duration = bounds.upper.getTime() - bounds.lower.getTime();
  const previousRevenue = revenueOf(
    orders.filter(
      (o) =>
        new Date(o.created_at).getTime() >= bounds.lower.getTime() - duration &&
        new Date(o.created_at) < bounds.lower,
    ),
  );
  const growth = previousRevenue
    ? ((revenue - previousRevenue) / previousRevenue) * 100
    : revenue
      ? null
      : 0;
  const best = bestSellers(filtered).slice(0, 5);
  const stats = [
    {
      label: 'Total revenue',
      value: connected ? (access.includes('orders') ? money(revenue) : 'Restricted') : '—',
      icon: Wallet,
      note: 'Verified paid orders',
    },
    {
      label: 'Total orders',
      value: connected
        ? access.includes('orders')
          ? filtered.length.toLocaleString()
          : 'Restricted'
        : '—',
      icon: ShoppingBag,
      note: 'In selected period',
    },
    {
      label: 'Total customers',
      value: connected
        ? access.includes('customers')
          ? customers.length.toLocaleString()
          : 'Restricted'
        : '—',
      icon: Users,
      note: 'Registered customers',
    },
    {
      label: 'Total products',
      value: connected
        ? access.includes('products')
          ? products.length.toLocaleString()
          : 'Restricted'
        : '—',
      icon: Package,
      note: 'Across your catalogue',
    },
  ];
  const previousOrders = orders.filter(o => {
    const time = new Date(o.created_at).getTime();
    return time >= bounds.lower.getTime() - duration - 1 && time < bounds.lower.getTime();
  });
  const dayKey = (time: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(time));
  const bucket = (time: number) => {
    const key = dayKey(time);
    if (granularity === 'monthly') return key.slice(0, 7);
    if (granularity === 'weekly') {
      const date = new Date(`${key}T00:00:00+05:00`);
      date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
      return dayKey(date.getTime());
    }
    return key;
  };
  const buckets = new Map<string, { date: string; revenue: number; previous: number }>();
  if (connected && access.includes('orders')) {
    for (let time = bounds.lower.getTime(), i = 0; time <= bounds.upper.getTime() && i < 3660; time += 86400000, i++) {
      const key = bucket(time);
      buckets.set(key, { date: key, revenue: 0, previous: 0 });
    }
    for (const order of paid) {
      const key = bucket(new Date(order.created_at).getTime());
      const point = buckets.get(key);
      if (point) point.revenue += Number(order.data.total_minor || 0) / 100;
    }
    for (const order of previousOrders.filter(o => o.data.payment_status === 'paid' && !['cancelled', 'returned'].includes(String(o.data.status)))) {
      const point = buckets.get(bucket(new Date(order.created_at).getTime() + duration + 1));
      if (point) point.previous += Number(order.data.total_minor || 0) / 100;
    }
  }
  const chart = [...buckets.values()];
  const lowStock = inventory.filter(o => Number(o.data.stock) <= Number(o.data.threshold ?? 5));
  const categories = new Map<string, number>();
  for (const seller of bestSellers(filtered)) {
    const product = products.find(p => p.id === seller.id);
    const category = String(product?.data.category || 'Uncategorized');
    categories.set(category, (categories.get(category) || 0) + seller.data.revenue_minor);
  }
  const recent = (rows: RecordRow[]) => [...rows].sort((a,b) => b.created_at.localeCompare(a.created_at)).slice(0,5);
  const statuses = [
    'pending',
    'confirmed',
    'processing',
    'packed',
    'shipped',
    'delivered',
    'cancelled',
    'returned',
  ]
    .map((name) => ({ name, value: filtered.filter((o) => o.data.status === name).length }))
    .filter((s) => s.value);
  const colors = [
    '#c5a059',
    '#0d1b33',
    '#8c9c83',
    '#b6c5cd',
    '#d5c4a8',
    '#537c66',
    '#b86b66',
    '#b3a5bb',
  ];
  function download() {
    const blob = new Blob(
      [csv(filtered.map((o) => ({ id: o.id, ...o.data, created_at: o.created_at })))],
      { type: 'text/csv;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = demo ? 'affan-DEMO-orders.csv' : 'affan-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <motion.div className="premium-dashboard"
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {demo && <div className="demo-indicator" role="status" title="Read-only development preview. Sample records are isolated; no database writes."><Database size={16}/>Demo Mode · Sample Data</div>}
      <div className="page-title">
        <div>
          
          <h1>Dashboard Overview</h1>
          <p>Welcome back. Here’s what’s happening at Affan Boutique.</p>
        </div>
        <div className="page-actions">
          <Button variant="outline" onClick={refresh} disabled={refreshing}><RefreshCw size={16} className={refreshing ? 'refresh-spinning' : ''}/>{refreshing ? 'Refreshing...' : 'Refresh'}</Button>
          <span title={!connected ? 'Connect your store or enable development demo mode to export.' : 'Export orders in the selected reporting period'}><Button variant="outline" onClick={download} disabled={!connected || !access.includes('orders')}><Download size={16}/>Export Report</Button></span>
          <details className="dashboard-quick-menu"><summary>Quick Actions <ChevronDown size={16}/></summary><div>{[
            {label:'Add Product',href:'/products?create=1',icon:Plus},{label:'Create Category',href:'/categories?create=1',icon:Package},{label:'Manage Orders',href:'/orders',icon:ShoppingBag},{label:'Update Inventory',href:'/inventory',icon:Warehouse},{label:'Create Coupon',href:'/coupons?create=1',icon:TicketPercent},{label:'Publish Banner',href:'/hero_banners?create=1',icon:ImageIcon},{label:'View Reports',href:'/reports',icon:FileChartColumn}
          ].map(a=><Link key={a.label} href={a.href} onClick={e=>e.currentTarget.closest('details')?.removeAttribute('open')}><a.icon size={18}/>{a.label}</Link>)}</div></details>
          <Link className="button primary" href="/products?create=1">
            <Plus size={17} /> Add product
          </Link>
        </div>
      </div>
      {refreshedAt && !demo && <p className="refresh-time">Last successful data refresh: <time dateTime={refreshedAt}>{new Date(refreshedAt).toLocaleString('en-PK')}</time></p>}
      {!connected ? <SetupCard error={error} /> : <>
      <div className="dashboard-toolbar">
        <div className="section-tabs">
          <span className="active">Store overview</span>
          <Link href="/analytics">
            Sales analytics <ArrowUpRight size={13} />
          </Link>
        </div>
        <div className="date-control">
          <CalendarDays size={16} />
          <select
            aria-label="Dashboard date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            <option value="1">Today</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="custom">Custom dates</option>
          </select>
          <ChevronDown size={13} />
        </div>
      </div>
      {range === 'custom' && (
        <div className="date-fields">
          <label>
            From
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
      )}
      <div className="stat-grid">
        {stats.map((s, i) => (
          <motion.div className={`stat-card ${i === 0 ? 'revenue-card' : ''}`} key={s.label} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.06 }}>
            <div className="stat-top">
              <span>{s.label}</span>
              <s.icon size={18} />
            </div>
            <div className="stat-value"><CountValue value={s.value} /></div>
<div className="stat-note">
              <span className="tiny-line" />
              {s.note}
            </div>
            {connected && access.includes(i < 2 ? 'orders' : i === 2 ? 'customers' : 'products') && <div className="kpi-comparison">{i === 0 ? <>Previous: {money(previousRevenue)}{previousRevenue > 0 && growth !== null && <span className="metric-growth">{growth >= 0 ? <TrendingUp size={14}/> : <TrendingDown size={14}/>} {Math.abs(growth).toFixed(1)}%</span>}</> : i === 1 ? `Previous period: ${previousOrders.length}` : 'All time · Current total'}</div>}
            {connected && access.includes(i < 2 ? 'orders' : i === 2 ? 'customers' : 'products') && <Sparkline rows={i < 2 ? filtered : i === 2 ? customers : products} revenue={i === 0} lower={bounds.lower.getTime()} upper={bounds.upper.getTime()} />}
                        <Link className="kpi-navigation" href={['/reports','/orders','/customers','/products'][i]}>View {i === 0 ? 'report' : s.label.replace('Total ','')}<ArrowUpRight size={14}/></Link>
          </motion.div>
        ))}
      </div>
      <div className="chart-grid">
        <section className="panel sales-panel">
          <div className="panel-heading">
            <div>
              <h2>Revenue Performance</h2>
              <p>Your revenue story over time</p>
            </div>
            <div className="chart-filters" aria-label="Revenue interval">{['daily','weekly','monthly'].map(value => <button key={value} aria-pressed={granularity === value} onClick={() => setGranularity(value)}>{value}</button>)}</div>
          </div>
          <div className="chart-summary">
            <strong>{connected ? money(revenue) : '—'}</strong>
            <span>Current period · Avg paid order {money(paid.length ? Math.round(revenue / paid.length) : 0)}<br />Previous: {access.includes('orders') ? money(previousRevenue) : 'Unavailable'}</span>
          </div>
          <div className="chart-area">
            {chart.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0d1b33" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#0d1b33" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#eee9e0" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={12} minTickGap={28} tickFormatter={v => String(v).slice(5)} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} width={65} tickFormatter={v => `PKR ${Number(v) >= 1000 ? `${Number(v)/1000}k` : v}`} />
                  <Tooltip formatter={(v) => money(Number(v) * 100)} />
                  <Area dataKey="previous" name="Previous period" stroke="#c5a059" fill="transparent" strokeDasharray="5 4" animationDuration={400} isAnimationActive={!reduced} />
                  <Area animationDuration={450} isAnimationActive={!reduced}
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0d1b33"
                    strokeWidth={2}
                    fill="url(#revenue)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-chart">
                <div className="chart-grid-lines" />
                <ChartEmpty />
                <p>
                  {connected
                    ? 'Your first paid order starts the story.'
                    : 'Your revenue story starts here.'}
                </p>
                <span>
                  {connected
                    ? 'Revenue is based on verified payments.'
                    : 'Connect your store to see live sales performance.'}
                </span>
              </div>
            )}
          </div>
          <div className="panel-foot">
            <span>
              <Info size={13} /> Paid orders, excluding cancellations and returns
            </span>
            <Link href="/analytics">
              View analytics <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Order overview</h2>
              <p>A closer look at every order</p>
            </div>
            <ShoppingBag size={18} />
          </div>
          <div className="donut-wrap">
            {statuses.length ? (
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={statuses}
                    innerRadius={65}
                    outerRadius={85}
                    dataKey="value"
                    stroke="none" animationDuration={400} isAnimationActive={!reduced} onClick={s => { router.push(`/orders?status=${encodeURIComponent(String(s.name))}`); }}
                  >
                    {statuses.map((s, i) => (
                      <Cell key={s.name} fill={colors[i]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-donut" />
            )}
            <div className="donut-center">
              <strong>{connected ? filtered.length : '—'}</strong>
              <span>Total orders</span>
            </div>
          </div>
          <div className="status-list">
            {statuses.map((s, i) => <Link className="order-status-link" key={s.name} href={`/orders?status=${s.name}`}><span><i style={{background:colors[i]}} />{s.name}</span><strong>{s.value} <small>{Math.round(s.value / filtered.length * 100)}%</small></strong></Link>)}
            {!statuses.length && <p className="muted">{connected ? 'No orders in this period' : 'Order statuses appear after connection'}</p>}
          </div>
        </section>
      </div>
      <div className="operations-strip attention-strip" aria-label="Orders that need attention">
        {[
          { label: 'Pending orders', icon: Clock, value: filtered.filter((o) => o.data.status === 'pending').length, href: '/orders?status=pending' },
          { label: 'Low-stock products', icon: Warehouse, value: inventory.filter(o => Number(o.data.stock) > 0 && Number(o.data.stock) <= Number(o.data.threshold ?? 5)).length, href: '/inventory?status=low_stock' },
          { label: 'Out-of-stock products', icon: Package, value: inventory.filter(o => Number(o.data.stock) === 0).length, href: '/inventory?status=out_of_stock' },
        ].map((s) => (
          <Link href={s.href} key={s.label}>
            <s.icon size={19} />
            <div>
              <span>{s.label}</span>
              <strong>{s.value}</strong>
            </div>
            <MoveUpRight size={15} />
          </Link>
        ))}
      </div>
      <div className="work-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Recent orders</h2>
              <p>The latest from your boutique</p>
            </div>
            <Link className="text-link" href="/orders">
              View all orders <ArrowUpRight size={14} />
            </Link>
          </div>
          <DataTable
            rows={recent(filtered)}
            columns={['number', 'customer_name', 'total_minor', 'status', 'payment_status']}
            emptyTitle="Every order begins a new story"
            emptyText="Orders will appear here when a customer checks out."
          />
        </section>
        <section className="panel inventory-summary">
          <div className="panel-heading"><div><h2>Inventory Overview</h2><p>Availability across your catalogue</p></div><Warehouse size={19}/></div>
          <div className="inventory-metrics">
            <div><span>Units available</span><strong>{inventory.reduce((sum, item) => sum + Math.max(0, Number(item.data.stock) || 0), 0).toLocaleString()}</strong></div>
            <div><span>Tracked variants</span><strong>{inventory.length.toLocaleString()}</strong></div>
            <div><span>Healthy stock</span><strong>{inventory.filter(item => Number(item.data.stock) > Number(item.data.threshold ?? 5)).length.toLocaleString()}</strong></div>
          </div>
          <div className="panel-foot"><span>Current inventory snapshot</span><Link href="/inventory">Manage stock <ArrowUpRight size={14}/></Link></div>
        </section>
      </div>
      <div className="dashboard-detail-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Low Stock Alerts</h2>
              <p className="stock-badges">
                <span className="stock-badge warn">{inventory.filter((o) => Number(o.data.stock) > 0 && Number(o.data.stock) <= Number(o.data.threshold ?? 5)).length} low</span>
                <span className="stock-badge out">{inventory.filter((o) => Number(o.data.stock) === 0).length} out of stock</span>
              </p>
            </div>
            <Link href="/inventory">Inventory</Link>
          </div>
          <DataTable rows={lowStock.slice(0,5)} columns={['sku','stock','threshold']} emptyTitle="No low stock alerts" emptyText="Stock alerts appear when variants reach their threshold."/>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Best-selling pieces</h2>
              <p>What your customers are loving</p>
            </div>
            <Link href="/reports" aria-label="Open reports">
              <ArrowUpRight size={17} />
            </Link>
          </div>
          <DataTable
            rows={best}
            columns={['name', 'quantity', 'revenue_minor']}
            emptyTitle="No sales in this period"
            emptyText="Best sellers are calculated from actual order items."
          />
        </section>
        <section className="panel"><div className="panel-heading"><h2>Category Performance</h2><BarChart3 size={20}/></div>{categories.size ? <div className="category-list">{[...categories].map(([name,value]) => <div key={name}><span>{name}</span><strong>{money(value)}</strong><progress value={value} max={Math.max(...categories.values(),1)}/></div>)}</div> : <Empty icon={BarChart3} text="Category sales will appear with paid orders."/>}</section>
        <section className="panel"><div className="panel-heading"><h2>Recent Customers</h2><Link href="/customers">Customers</Link></div><DataTable rows={recent(customers)} columns={['name','email']} emptyTitle="No customers yet" emptyText="Registered customers will appear here."/></section>
        <section className="panel span-all"><div className="panel-heading"><h2>Recent Activity</h2><Activity size={20}/></div><DataTable rows={recent(activity)} columns={['actor','resource','action']} emptyTitle="No activity to display" emptyText="Store changes will appear here."/></section>
      </div>
      </>}
    </motion.div>
  );
}
function SetupCard({ error }: { error?: string }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  async function retry() {
    setChecking(true);
    try { const response = await fetch('/api/health', { cache: 'no-store' }); const status = await response.json(); setMessage(status.message || 'Connection check completed.'); } catch { setMessage('Unable to reach the server. Please retry.'); }
    router.refresh();
    setChecking(false);
  }
  const steps = [
    { icon: KeyRound, title: 'Add your Supabase keys', text: <>Set <code>SUPABASE_URL</code>, <code>SUPABASE_ANON_KEY</code> and <code>APP_URL</code> in <code>admin-panel/.env.local</code>.</> },
    { icon: RefreshCw, title: 'Verify database connectivity', text: <>Restart the server after configuration, then use Check again below.</> },
    { icon: ShieldCheck, title: 'Import or create products', text: <><Link href="/products?create=1">Create your first product</Link> once your store is verified.</> },
  ];
  const preview = ['Revenue, orders, customers and products at a glance', 'Revenue trend with previous-period comparison', 'Orders that need attention and low-stock alerts', 'Best sellers, category sales and recent activity'];
  return (
    <section className={`setup-card ${error ? 'has-error' : ''}`} aria-labelledby="setup-title">
      <div className="setup-main">
        <span className="setup-icon">{error ? <TriangleAlert size={22} /> : <Database size={22} />}</span>
        <h2 id="setup-title">{error ? 'We couldn’t load your dashboard' : 'Connect your store to get started'}</h2>
        <p>{error ? error : 'Your dashboard fills in automatically once Affan Boutique’s database is connected. '}</p>
        <ol className="setup-steps">
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="setup-step-no">{i + 1}</span>
              <div><strong>{s.title}</strong><p>{s.text}</p></div>
            </li>
          ))}
        </ol>
        {message && <p role="status">{message}</p>}<div className="setup-actions">
          <Link className="button primary" href="/setup">Open setup <ArrowUpRight size={15} /></Link>
          <Button variant="outline" onClick={retry} disabled={checking}><RefreshCw size={15} />{checking ? 'Checking…' : 'Check again'}</Button>
        </div>
      </div>
      <aside className="setup-preview">
        <p className="eyebrow">ONCE CONNECTED</p>
        <ul>{preview.map(p => <li key={p}><CheckCheck size={15} />{p}</li>)}</ul>
      </aside>
    </section>
  );
}
function ChartEmpty() { return <BarChart3 size={34} strokeWidth={1.5} />; }
function Empty({icon: Icon, text}: {icon: typeof BarChart3; text: string}) { return <div className="dashboard-empty"><Icon size={28}/><p>{text}</p></div>; }
function CountValue({value}: {value: string}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const number = Number(value.replace(/[^0-9.]/g,''));
    if (reduced || !/[0-9]/.test(value)) return;
    const currency = value.includes('PKR') || value.includes('Rs');
    const controls = animate(0, number, { duration: .45, onUpdate: current => { if(ref.current) ref.current.textContent = currency ? money(Math.round(current * 100)) : Math.round(current).toLocaleString(); }, onComplete: () => { if(ref.current) ref.current.textContent = value; } });
    return () => controls.stop();
  },[value,reduced]);
  return <span ref={ref}>{value}</span>;
}
function Sparkline({rows,revenue,lower,upper}: {rows:RecordRow[];revenue:boolean;lower:number;upper:number}) {
  const values = Array.from({length:14},(_,i) => {
    const from = lower + (upper-lower)*i/14, to = lower+(upper-lower)*(i+1)/14;
    const part = rows.filter(r => new Date(r.created_at).getTime() >= from && new Date(r.created_at).getTime() <= to);
    return {value:revenue ? revenueOf(part)/100 : part.length};
  });
  return <div className="kpi-spark" aria-label="Trend from actual records"><ResponsiveContainer width="100%" height={34}><AreaChart data={values}><Area dataKey="value" stroke="currentColor" fill="currentColor" fillOpacity={.08} strokeWidth={1.5} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>;
}
