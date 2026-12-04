'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import type { ConnectionStatus } from '@/lib/connection';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Package,
  LayoutGrid,
  Layers,
  Warehouse,
  ShoppingBag,
  Users,
  TicketPercent,
  PanelsTopLeft,
  Image,
  Frame,
  Clapperboard,
  Megaphone,
  Images,
  CreditCard,
  Truck,
  FileChartColumn,
  MessagesSquare,
  UserCog,
  ShieldCheck,
  History,
  Settings,
  Search,
  Bell,
  ChevronDown,
  LogOut,
  Command,
  ExternalLink,
  Database, Store, RefreshCw, UserRound,
} from 'lucide-react';
import { resources } from '@/lib/resources';
import { allowed, type Role } from '@/lib/domain';
import { toast } from 'sonner';
const icons: Record<string, typeof Package> = {
  dashboard: LayoutDashboard,
  analytics: ChartNoAxesCombined,
  products: Package,
  categories: LayoutGrid,
  collections: Layers,
  inventory: Warehouse,
  orders: ShoppingBag,
  customers: Users,
  coupons: TicketPercent,
  homepage: PanelsTopLeft,
  hero_banners: Image,
  promotional_banners: Frame,
  splash: Clapperboard,
  announcements: Megaphone,
  media: Images,
  payments: CreditCard,
  shipping: Truck,
  reports: FileChartColumn,
  support: MessagesSquare,
  admin_users: UserCog,
  roles: ShieldCheck,
  activity: History,
  settings: Settings,
};
export function Shell({
  children,
  connection,
  user,
}: {
  children: React.ReactNode;
  connection: ConnectionStatus;
  user: { name: string; email?: string; role: Role } | null;
}) {
  const path = usePathname(),
    router = useRouter();
  const [open, setOpen] = useState(false),
    [search, setSearch] = useState(''),
    [notifications, setNotifications] = useState(false),
    [profile, setProfile] = useState(false);
  const connected = connection.verified;
  const [health, setHealth] = useState(connection);
  const [checking, setChecking] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  const [accountOpen, setAccountOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape') { setSearch(''); setProfile(false); setNotifications(false); }
    }
    function dismiss(event: MouseEvent) {
      if (!headerRef.current?.contains(event.target as Node)) { setSearch(''); setProfile(false); setNotifications(false); }
    }
    document.addEventListener('keydown', keyboard);
    document.addEventListener('mousedown', dismiss);
    return () => { document.removeEventListener('keydown', keyboard); document.removeEventListener('mousedown', dismiss); };
  }, []);
  useEffect(() => {
    let frame = 0;
    try {
      const saved = localStorage.getItem('affan-sidebar-open');
      const savedOpen = saved === null ? window.matchMedia('(min-width: 1025px)').matches : saved === 'true';
      const groups: unknown = JSON.parse(localStorage.getItem('affan-sidebar-closed-groups') || '[]');
      const scroll = Number(localStorage.getItem('affan-nav-scroll') || sessionStorage.getItem('affan-nav-scroll') || 0);
      frame = requestAnimationFrame(() => {
        setOpen(savedOpen);
        if (Array.isArray(groups)) setClosedGroups(groups.filter((g): g is string => typeof g === 'string'));
        requestAnimationFrame(() => { if (navRef.current && Number.isFinite(scroll)) navRef.current.scrollTop = scroll; });
      });
    } catch {}
    return () => cancelAnimationFrame(frame);
  }, []);
  function changeNavigation(next: boolean) {
    setOpen(next);
    try { localStorage.setItem('affan-sidebar-open', String(next)); } catch {}
    if (!next) { setAccountOpen(false); mobileButtonRef.current?.focus(); }
  }
  function toggleGroup(group: string) {
    const next = closedGroups.includes(group) ? closedGroups.filter(g => g !== group) : [...closedGroups, group];
    setClosedGroups(next);
    try { localStorage.setItem('affan-sidebar-closed-groups', JSON.stringify(next)); } catch {}
  }
  function saveScroll(top: number) {
    try { localStorage.setItem('affan-nav-scroll', String(top)); } catch {}
  }

  useEffect(() => {
    function dismiss(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    }
    document.addEventListener('mousedown', dismiss);
    return () => document.removeEventListener('mousedown', dismiss);
  }, []);
  async function retryConnection() {
    setChecking(true);
    try {
      const response = await fetch('/api/health', { cache: 'no-store' });
      const result: ConnectionStatus = await response.json();
      setHealth(result);
      router.refresh();
    } catch {
      setHealth({ ...connection, configured: true, verified: false, message: 'Unable to reach the server. Please retry.' });
    } finally { setChecking(false); }
  }
  const connectionLabel = checking ? 'Connecting' : health.verified ? 'Connected' : health.configured ? 'Connection failed' : 'Setup required';
  const navigationGroups: Record<string, string[]> = {
    Overview: ['dashboard', 'analytics'],
    Commerce: ['orders', 'products', 'categories', 'collections', 'inventory', 'customers', 'coupons'],
    Content: ['homepage', 'hero_banners', 'promotional_banners', 'splash', 'announcements', 'media'],
    Business: ['payments', 'shipping', 'reports', 'support'],
    Administration: ['admin_users', 'roles', 'activity', 'settings'],
  };
  const navigationLabels: Record<string, string> = { coupons: 'Discounts', hero_banners: 'Banners', promotional_banners: 'Promotional Banners', splash: 'Splash Animation', media: 'Media Library', support: 'Customer Support', admin_users: 'Admin Users', roles: 'Roles and Permissions', activity: 'Activity Logs' };
  const nav = [
    { key: 'dashboard', title: 'Dashboard', group: 'Workspace' },
    { key: 'analytics', title: 'Analytics', group: 'Workspace' },
    ...resources.map(({ key, title, group }) => ({ key, title, group })),
    { key: 'reports', title: 'Reports', group: 'Business Management' },
    { key: 'roles', title: 'Roles & Permissions', group: 'Administration' },
  ].map(item => ({ ...item, title: navigationLabels[item.key] || item.title, group: Object.entries(navigationGroups).find(([, keys]) => keys.includes(item.key))?.[0] || item.group })).filter(
    (r) =>
      !connected ||
      !user ||
      ['dashboard', 'analytics', 'reports', 'roles'].includes(r.key) ||
      allowed(user.role, r.key),
  );
  const isActive = (key: string) => path === `/${key}` || path.startsWith(`/${key}/`);
  const order = ['dashboard','analytics','orders','products','categories','collections','inventory','customers','coupons','homepage','hero_banners','promotional_banners','splash','announcements','media','payments','shipping','reports','support','admin_users','roles','activity','settings'];
  nav.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const current = nav.find((n) => isActive(n.key))?.title ?? 'Connection & Setup';
  const groups = Object.keys(navigationGroups);
  useEffect(() => {
    if (!open) return;
    const media = window.matchMedia('(max-width: 1024px)');
    const previous = document.body.style.overflow;
    function syncViewport() { document.body.style.overflow = media.matches ? 'hidden' : previous; }
    syncViewport();
    media.addEventListener('change', syncViewport);
    sidebarRef.current?.querySelector<HTMLElement>('button')?.focus();
    function keyboard(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !media.matches) return;
      const elements = [mobileButtonRef.current, ...Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a, button:not([disabled])') || [])].filter((el): el is HTMLElement => !!el && !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
      const first = elements[0], last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener('keydown', keyboard);
    return () => { document.body.style.overflow = previous; media.removeEventListener('change', syncViewport); document.removeEventListener('keydown', keyboard); };
  }, [open]);
  async function logout() {
    const r = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    if (r.ok) {
      router.push('/login');
      router.refresh();
    } else toast.error('Could not sign out. Try again.');
  }
  return (
    <Tooltip.Provider delayDuration={200}>
      <div className={`workspace demand-navigation ${open ? 'navigation-open' : ''}`}>
        <aside ref={sidebarRef} id="admin-sidebar" className="sidebar premium-sidebar" inert={!open} aria-hidden={!open} aria-label="Administration sidebar">
          <div className="brand-header">
            <Link href="/dashboard" className="brand" aria-label="Affan Boutique dashboard">
              <div className="brand-image"><img src="/brand/logo.png" alt="Affan Boutique — A Group of Junaid Fabrics" /></div>
              <span>SUPER ADMIN PORTAL</span>
            </Link>
          </div>
          <div className="workspace-label" title="Affan Boutique store management">
            <Store size={20} />
            <div>Affan Boutique<small>Store management</small></div>
          </div>
          <nav ref={navRef} aria-label="Main navigation" onScroll={e => saveScroll(e.currentTarget.scrollTop)}>
            {groups.filter(group => nav.some(n => n.group === group)).map((group) => (
              <div className="nav-group" key={group}>
                <button className="nav-group-toggle" aria-expanded={!closedGroups.includes(group)} aria-controls={`group-${group.replaceAll(' ', '-')}`} onClick={() => toggleGroup(group)}>
                  <span>{group}</span><ChevronDown size={13} className={closedGroups.includes(group) ? 'group-closed' : ''} />
                </button>
                <div id={`group-${group.replaceAll(' ', '-')}`} inert={closedGroups.includes(group)} className={`nav-group-items ${closedGroups.includes(group) ? 'is-closed' : ''}`}><div>
                {nav
                  .filter((n) => n.group === group)
                  .map((n) => {
                    const Icon = icons[n.key];
                    return (
                      <Tooltip.Root key={n.key}>
                        <Tooltip.Trigger asChild>
                          <Link
                            className={isActive(n.key) ? 'nav-link selected' : 'nav-link'}
                            href={`/${n.key}`}
                            aria-current={isActive(n.key) ? 'page' : undefined}
                          >
                            <Icon size={18} />
                            <span>{n.title}</span>
                            
                          </Link>
                        </Tooltip.Trigger>

                      </Tooltip.Root>
                    );
                  })}
                </div></div>
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="database-status" title={health.message}>
              <Database size={18} /><div className="database-copy"><span>Database connection</span><strong role="status"><i className={`status-dot ${health.verified ? 'is-connected' : checking ? 'is-connecting' : 'needs-setup'}`} />{connectionLabel}</strong></div>
              {health.verified || !health.configured ? <Link href="/setup" className="status-action" aria-label="Database setup"><Settings size={15} /></Link> : <button className="status-action" onClick={retryConnection} disabled={checking} aria-label="Retry database connection"><RefreshCw size={15} /></button>}
            </div>
            <div className="sidebar-account" ref={accountRef} onKeyDown={event => { if (event.key === 'Escape') { setAccountOpen(false); accountRef.current?.querySelector('button')?.focus(); } }}>
              <button className="account-trigger" aria-expanded={accountOpen} aria-controls="sidebar-account-menu" onClick={() => setAccountOpen(!accountOpen)} title={user?.name || 'Administrator access'}>
                <span className="account-avatar">{user ? user.name.split(' ').map(n => n[0]).slice(0, 2).join('') : <UserRound size={20} />}</span>
                <span className="account-copy"><strong>{user?.name || 'Store workspace'}</strong><small>{user?.role.replaceAll('_', ' ') || 'Not signed in'}</small></span><ChevronDown size={14} />
              </button>
              {accountOpen && <div id="sidebar-account-menu" className="account-menu">
                <p>{user?.email || 'Connect your store to sign in'}</p>
                {user ? <><Link href="/login?reset=1" onClick={() => setAccountOpen(false)}><UserRound size={16} />Profile settings</Link><Link href="/login?reset=1" onClick={() => setAccountOpen(false)}><Settings size={16} />Account settings</Link><button onClick={logout}><LogOut size={16} />Logout</button></> : <Link href="/setup"><Database size={16} />Connection setup</Link>}
              </div>}
            </div>

          </div>
        </aside>
        <div className="navigation-backdrop" aria-hidden="true" />
        <div className="main-shell">
          <header ref={headerRef} className="topbar">
            <button ref={mobileButtonRef} className="icon-button navigation-toggle" title={open ? 'Close navigation' : 'Open navigation'} aria-controls="admin-sidebar" aria-expanded={open} onClick={() => changeNavigation(!open)} aria-label={open ? 'Close navigation' : 'Open navigation'}>
              <span className={`hamburger-lines ${open ? 'is-open' : ''}`} aria-hidden="true"><span/><span/><span/></span>
            </button>
            <div className="breadcrumbs">
              Workspace <span>/</span>
              <strong>{current}</strong>
            </div>
            <div className="top-actions">{path !== '/dashboard' && <Link className={`header-health ${health.verified ? 'verified' : ''}`} href="/setup" title={health.message}><Database size={16}/><span>{connectionLabel}</span></Link>}
              <div className="global-search">
                <Search size={16} />
                <input
                  ref={searchRef}
                  aria-label="Search pages"
                  aria-keyshortcuts="Control+K Meta+K"
                  placeholder="Search your workspace…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && search.trim()) {
                      const match = nav.find(item => item.title.toLowerCase().includes(search.trim().toLowerCase()));
                      if (match) { router.push(`/${match.key}`); setSearch(''); event.currentTarget.blur(); }
                    }
                  }}
                />
                <kbd>
                  <Command size={11} /> K
                </kbd>
                {search && (
                  <div className="search-results">
                    {nav
                      .filter((n) => n.title.toLowerCase().includes(search.toLowerCase()))
                      .map((n) => (
                        <Link key={n.key} href={`/${n.key}`} onClick={() => setSearch('')}>
                          {n.title}
                        </Link>
                      ))}
                    {!nav.some((n) => n.title.toLowerCase().includes(search.toLowerCase())) && (
                      <p>No matching pages.</p>
                    )}
                  </div>
                )}
              </div>
              <div className="menu-wrap">
                <button
                  className="icon-button notification"
                  aria-label="Notifications"
                  aria-expanded={notifications}
                  title="Notifications"
                  onClick={() => { setNotifications(!notifications); setProfile(false); }}
                >
                  <Bell size={19} />
                </button>
                {notifications && (
                  <div className="popover">
                    <strong>Store notifications</strong>
                    <p>
                      {connected
                        ? 'Low-stock alerts are available on Inventory.'
                        : 'Connect your store to receive stock and order notifications.'}
                    </p>
                    <Link
                      href={connected ? '/inventory' : '/setup'}
                      onClick={() => setNotifications(false)}
                    >
                      View {connected ? 'inventory' : 'setup'}
                    </Link>
                  </div>
                )}
              </div>
              <div className="top-divider" />
              <div className="menu-wrap">
                <button className="profile" aria-label="Administrator account" aria-expanded={profile} onClick={() => { setProfile(!profile); setNotifications(false); }}>
                  <span className="avatar">
                    {user?.name
                      ?.split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('') || 'AB'}
                  </span>
                  <span>
                    {user?.name || 'Affan workspace'}
                    <small>{user?.role.replaceAll('_', ' ') || 'Not signed in'}</small>
                  </span>
                  <ChevronDown size={14} />
                </button>
                {profile && (
                  <div className="popover">
                    <strong>{user?.email || 'Store not connected'}</strong>
                    {connected ? (
                      <>
                        <Link href="/login?reset=1">Change password</Link>
                        <button onClick={logout}>
                          <LogOut size={14} /> Sign out
                        </button>
                      </>
                    ) : (
                      <Link href="/setup">Configure backend</Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>
          {!connected && path === '/setup' && (
            <div className="connection-strip">
              <Database size={16} />
              <strong>Connection required</strong>
              <span>{health.message}</span>
              <button className="connection-retry" onClick={retryConnection} disabled={checking}><RefreshCw size={14}/>{checking ? 'Checking…' : 'Retry'}</button><Link href="/setup">
                Connect Store <ExternalLink size={14} />
              </Link>
            </div>
          )}
          <main id="main-content">{children}</main>
          <footer className="app-footer">
            <span>
              AFFAN BOUTIQUE <span>·</span> A Group of Junaid Fabrics
            </span>
            <span>Crafted with care. Managed with clarity.</span>
          </footer>
        </div>
      </div>
    </Tooltip.Provider>
  );
}
