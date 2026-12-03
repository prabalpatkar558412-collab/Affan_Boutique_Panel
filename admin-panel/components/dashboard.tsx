'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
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
  X,
  Boxes,
  Info,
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
}: {
  orders: RecordRow[];
  products: RecordRow[];
  customers: RecordRow[];
  inventory: RecordRow[];
  activity: RecordRow[];
  connected: boolean;
  error?: string;
  access: string[];
}) {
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
  const chart = Object.entries(
    paid.reduce(
      (acc, o) => {
        const day = o.created_at.slice(0, 10);
        acc[day] = (acc[day] || 0) + Number(o.data.total_minor) / 100;
        return acc;
      },
      {} as Record<string, number>,
    ),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, revenue]) => ({
      date: new Date(date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
      revenue,
    }));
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
    a.download = 'affan-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="page-title">
        <div>
          <p className="eyebrow">YOUR BOUTIQUE, AT A GLANCE</p>
          <h1>Dashboard</h1>
          <p>Welcome back. Here’s what’s happening at Affan Boutique.</p>
        </div>
        <div className="page-actions">
          <Button variant="outline" onClick={download} disabled={!connected}>
            <Download size={16} /> Export report
          </Button>
          <Link className="button primary" href="/products">
            <Plus size={17} /> Add product
          </Link>
        </div>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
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
          <div className="stat-card" key={s.label}>
            <div className="stat-top">
              <span>{s.label}</span>
              <s.icon size={18} />
            </div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-note">
              <span className="tiny-line" />
              {s.note}
            </div>
            <div className={`stat-accent a${i}`} />
          </div>
        ))}
      </div>
      {connected && access.includes('orders') && (
        <div className="operations-strip">
          <div className="metric-detail">
            <span>Average paid order</span>
            <strong>{money(paid.length ? Math.round(revenue / paid.length) : 0)}</strong>
          </div>
          <div className="metric-detail">
            <span>Revenue growth</span>
            <strong>{growth === null ? 'No prior revenue' : `${growth.toFixed(1)}%`}</strong>
          </div>
          <div className="metric-detail">
            <span>Cancelled orders</span>
            <strong>{filtered.filter((o) => o.data.status === 'cancelled').length}</strong>
          </div>
          <div className="metric-detail">
            <span>Previous period revenue</span>
            <strong>{money(previousRevenue)}</strong>
          </div>
        </div>
      )}
      <div className="chart-grid">
        <section className="panel sales-panel">
          <div className="panel-heading">
            <div>
              <h2>Sales performance</h2>
              <p>Your revenue story over time</p>
            </div>
            <span className="legend">
              <i /> Revenue <span>PKR</span>
            </span>
          </div>
          <div className="chart-summary">
            <strong>{connected ? money(revenue) : '—'}</strong>
            <span>Total revenue in selected period</span>
          </div>
          <div className="chart-area">
            {chart.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#c5a059" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="#c5a059" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#eee9e0" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip formatter={(v) => money(Number(v) * 100)} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#bd9651"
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
                    stroke="none"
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
            {['pending', 'delivered', 'cancelled'].map((s, i) => (
              <div key={s}>
                <span>
                  <i style={{ background: colors[i === 1 ? 5 : i === 2 ? 6 : 0] }} />
                  {s === 'delivered' ? 'Completed' : s[0].toUpperCase() + s.slice(1)}
                </span>
                <strong>
                  {connected ? filtered.filter((o) => o.data.status === s).length : '—'}
                </strong>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="operations-strip">
        {[
          {
            label: 'Pending orders',
            icon: Clock,
            value: filtered.filter((o) => o.data.status === 'pending').length,
            href: '/orders',
          },
          {
            label: 'Completed orders',
            icon: CheckCheck,
            value: filtered.filter((o) => o.data.status === 'delivered').length,
            href: '/orders',
          },
          {
            label: 'Low-stock variants',
            icon: Boxes,
            value: inventory.filter(
              (o) =>
                Number(o.data.stock) > 0 && Number(o.data.stock) <= Number(o.data.threshold || 5),
            ).length,
            href: '/inventory',
          },
          {
            label: 'Out of stock',
            icon: X,
            value: inventory.filter((o) => Number(o.data.stock) === 0).length,
            href: '/inventory',
          },
        ].map((s) => (
          <Link href={s.href} key={s.label}>
            <s.icon size={19} />
            <div>
              <span>{s.label}</span>
              <strong>{connected ? s.value : '—'}</strong>
            </div>
            <MoveUpRight size={15} />
          </Link>
        ))}
      </div>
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
          rows={filtered.slice(0, 5)}
          columns={['number', 'customer_name', 'total_minor', 'status', 'payment_status']}
          emptyTitle="Every order begins a new story"
          emptyText={
            connected
              ? 'Orders will appear here when a customer checks out.'
              : 'Connect your backend to see customer orders here.'
          }
        />
      </section>
      <div className="bottom-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Best-selling pieces</h2>
              <p>What your customers are loving</p>
            </div>
            <Link href="/reports">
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
        <section className="brand-note">
          <span className="eyebrow">THE AFFAN STANDARD</span>
          <h2>
            Timeless elegance.
            <br />
            Thoughtfully managed.
          </h2>
          <p>
            Your collections, your customers, your story.
            <br />
            All in one considered workspace.
          </p>
          <Link href="/homepage">
            Curate your storefront <ArrowUpRight size={16} />
          </Link>
          <div className="arch-outline" />
        </section>
      </div>
      {activity.length > 0 && (
        <section className="panel">
          <div className="panel-heading">
            <h2>Recent activity</h2>
          </div>
          <DataTable
            rows={activity.slice(0, 5)}
            columns={['actor', 'resource', 'action', 'created_at']}
          />
        </section>
      )}
    </motion.div>
  );
}
function ChartEmpty() {
  return (
    <svg width="64" height="35" viewBox="0 0 64 35" fill="none" aria-hidden="true">
      <path d="M2 30L16 21L28 25L42 8L52 13L62 2" stroke="#c5a059" strokeWidth="2" />
      <path d="M51 2H62V13" stroke="#c5a059" strokeWidth="2" />
    </svg>
  );
}
