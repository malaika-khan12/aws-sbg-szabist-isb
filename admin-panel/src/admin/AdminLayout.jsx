import { setBrowserChrome } from '../lib/chrome.js';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Briefcase, CalendarDays, ChevronRight, ChevronsLeft, ClipboardList, Globe, Handshake, IdCard, Images, KeyRound,
  LayoutDashboard, LogOut, Mail, Menu, Moon, Search, Settings, ShieldCheck, Sun, Users, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { Mark, Wordmark } from '../components/brand.jsx';
import { useApi } from '../lib/hooks.js';
import { api, setToken } from '../lib/api.js';
import { useToast } from '../lib/toast.jsx';
import { Button, Field, Modal, Spinner, PasswordInput } from '../components/ui.jsx';
import { initials, label } from '../lib/format.js';
import Unlock from './Unlock.jsx';
import './admin.css';

/** Sidebar links with one highlight that slides to the active page instead of jumping. */
function SideNav({ items, rail, collapsed }) {
  const { pathname } = useLocation();
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const reduce = useReducedMotion();
  const lastPath = useRef(null);
  // The highlight is positioned straight from the DOM (no React re-render), inside a ResizeObserver callback,
  // which runs before the browser paints, so it never trails its link by a frame.
  useLayoutEffect(() => {
    const nav = navRef.current; const pill = pillRef.current;
    if (!nav || !pill) return undefined;
    const place = (slide) => {
      const a = nav.querySelector('a[aria-current="page"]');
      if (!a) { pill.style.opacity = '0'; return; }
      pill.style.transition = slide ? 'transform .42s cubic-bezier(.22,1,.36,1), height .3s ease' : 'none';
      pill.style.opacity = '1';
      const r = a.getBoundingClientRect(); const n = nav.getBoundingClientRect(); // sub-pixel exact
      pill.style.width = `${r.width}px`;
      pill.style.height = `${r.height}px`;
      pill.style.transform = `translate(${r.left - n.left - nav.clientLeft}px, ${r.top - n.top - nav.clientTop + nav.scrollTop}px)`;
    };
    // Slide only when the page changes; when the sidebar opens or closes it simply follows its link.
    place(lastPath.current !== null && lastPath.current !== pathname && !reduce);
    lastPath.current = pathname;
    // ResizeObserver reports once as soon as it starts watching; skip that so it can't cancel the slide.
    let first = true;
    const ro = new ResizeObserver(() => { if (first) { first = false; return; } place(false); });
    ro.observe(nav);
    nav.querySelectorAll('a').forEach((a) => ro.observe(a));
    return () => ro.disconnect();
  }, [pathname, items.length, collapsed, reduce]);
  return (
    <nav ref={navRef} className="admin-nav relative flex-1 space-y-1 px-3 py-2" aria-label="Admin">
      {items.map(({ to, end, label: l, icon: Icon }) => (
        <NavLink key={to} to={to} end={end} title={rail && collapsed ? l : undefined}
          className={({ isActive }) => `admin-nav-link relative z-[1] flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'text-white' : 'hover:bg-white/10 hover:text-white'}`}>
          <Icon className="h-5 w-5 shrink-0" /><span className="admin-nav-label">{l}</span>
        </NavLink>
      ))}
      <span ref={pillRef} aria-hidden className="admin-nav-pill pointer-events-none absolute left-0 top-0 rounded-lg bg-azure" style={{ opacity: 0 }} />
    </nav>
  );
}

const NAV = [
  { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard' },
  { to: '/admin/events', label: 'Events', icon: CalendarDays, perm: 'events' },
  { to: '/admin/registrations', label: 'Registrations', icon: ClipboardList, perm: 'registrations' },
  { to: '/admin/team', label: 'Team', icon: Users, perm: 'team' },
  { to: '/admin/cards', label: 'Card Studio', icon: IdCard, perm: 'cards' },
  { to: '/admin/sponsors', label: 'Sponsors', icon: Handshake, perm: 'sponsors' },
  { to: '/admin/recruitment', label: 'Recruitment', icon: Briefcase, perm: 'recruitment' },
  { to: '/admin/messages', label: 'Messages', icon: Mail, perm: 'messages' },
  { to: '/admin/media', label: 'Media', icon: Images, perm: 'media' },
  { to: '/admin/settings', label: 'Settings', icon: Settings, perm: 'settings' },
  { to: '/admin/users', label: 'Admin users', icon: ShieldCheck, perm: 'users' },
];

function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean).slice(1);
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm text-slate-500">
      <Link to="/admin" className="hover:text-ink">Admin</Link>
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-1 truncate">
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className={i === parts.length - 1 ? 'font-semibold text-ink' : ''}>{/^[a-f0-9]{24}$/.test(p) ? 'Edit' : NAV.find((n) => n.to === `/admin/${p}`)?.label || label(p)}</span>
        </span>
      ))}
    </nav>
  );
}

function ChangePassword({ open, onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.post('/auth/change-password', f);
      setToken(r.token);
      toast.success('Password changed'); setF({ currentPassword: '', newPassword: '' }); onClose();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Change password" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Change password</Button></>}>
      <div className="space-y-3">
        <Field label="Current password"><PasswordInput value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
        <Field label="New password" help="At least 10 characters, with a letter and a number."><PasswordInput value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} autoComplete="new-password" /></Field>
      </div>
    </Modal>
  );
}

function useOutside(ref, fn) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && fn();
    const k = (e) => e.key === 'Escape' && fn();
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [ref, fn]);
}

const THEME_KEY = 'mlsa_admin_theme';
function initialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch { return 'light'; }
}

/** Light/dark for the admin panel only, remembered per browser. Colours cross-fade on switch. */
function useAdminTheme(shellRef) {
  const [theme, setTheme] = useState(initialTheme);
  const toggle = useCallback(() => {
    const shell = shellRef.current;
    shell?.classList.add('theme-fading');
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
      return next;
    });
    setTimeout(() => shell?.classList.remove('theme-fading'), 320);
  }, [shellRef]);
  return { theme, toggle };
}

function ThemeSwitch({ theme, onToggle }) {
  const dark = theme === 'dark';
  return (
    <button type="button" onClick={onToggle} data-theme={theme} className="admin-theme-toggle relative grid h-9 w-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
      <Sun className="admin-theme-icon admin-theme-sun absolute h-5 w-5" aria-hidden />
      <Moon className="admin-theme-icon admin-theme-moon absolute h-5 w-5" aria-hidden />
    </button>
  );
}

export default function AdminLayout() {
  const { user, loading, offline, logout, can } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [pw, setPw] = useState(false);
  const [unlocking, setUnlocking] = useState(true); // the unlock plays whenever the admin opens (sign-in or refresh), not between its pages
  const unlocked = useCallback(() => setUnlocking(false), []);
  const [q, setQ] = useState('');
  const menuRef = useRef(null); const bellRef = useRef(null); const shellRef = useRef(null);
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeBell = useCallback(() => setBell(false), []);
  useOutside(menuRef, closeMenu);
  useOutside(bellRef, closeBell);
  useEffect(() => setMobile(false), [pathname]);
  useEffect(() => {
    if (!mobile) return undefined;
    const k = (e) => e.key === 'Escape' && setMobile(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [mobile]);
  const { theme, toggle } = useAdminTheme(shellRef);
  const reduce = useReducedMotion();
  useEffect(() => {
    document.documentElement.classList.toggle('admin-theme-dark', theme === 'dark');
    setBrowserChrome(theme === 'dark' ? '#0E0524' : '#F8FAFC');
    return () => document.documentElement.classList.remove('admin-theme-dark');
  }, [theme]);

  const counts = useApi('/admin/messages/counts', undefined, { skip: !user || !can('messages') });
  // The inbox announces when a message is read, unread or deleted, so the bell's count updates straight away
  const reloadCounts = counts.reload;
  useEffect(() => {
    const onChange = () => reloadCounts?.();
    window.addEventListener('mlsa:messages-changed', onChange);
    return () => window.removeEventListener('mlsa:messages-changed', onChange);
  }, [reloadCounts]);

  if (loading) return (
    <div className="grid h-screen place-items-center text-center">
      <div><Spinner className="mx-auto h-8 w-8" />{offline && <p className="mt-3 text-sm text-slate-500">Can’t reach the server. Retrying…<br />You’re still signed in.</p>}</div>
    </div>
  );
  if (!user) return <Navigate to="/admin/login" replace state={{ from: pathname }} />;

  const items = NAV.filter((n) => can(n.perm));
  const unread = counts.data?.unread || 0;

  const sidebar = (rail) => (
    <div className="flex h-full flex-col bg-ink text-slate-300">
      <div className="admin-brand flex h-16 shrink-0 items-center gap-3 px-4">
        {/* The website's logo, with the same beam travelling around the badge; the wordmark hides when the sidebar collapses */}
        <span className="logo-beam shrink-0"><span className="logo-beam__ring" aria-hidden><span className="logo-beam__spin" /></span><Mark className="h-9 w-9" size={36} /></span>
        <span className="admin-nav-label"><Wordmark light className="h-6" /></span>
      </div>
      <SideNav items={items} rail={rail} collapsed={collapsed} />
      <div className="admin-nav-foot shrink-0 space-y-1 border-t border-white/10 px-3 py-2">
        <a href="/" target="_blank" rel="noreferrer" title={rail && collapsed ? 'View website' : undefined} className="admin-nav-link flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10 hover:text-white"><Globe className="h-5 w-5 shrink-0" /><span className="admin-nav-label">View website</span></a>
        {rail && (
          <button onClick={() => setCollapsed(!collapsed)} className="admin-nav-link hidden w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10 hover:text-white lg:flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
            <ChevronsLeft className={`h-5 w-5 shrink-0 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} /><span className="admin-nav-label">Collapse</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div ref={shellRef} className={`admin-shell min-h-screen bg-slate-50 ${theme === 'dark' ? 'admin-dark' : ''}`}>
      <aside data-collapsed={collapsed} className={`admin-sidebar fixed inset-y-0 left-0 z-30 hidden lg:block ${collapsed ? 'w-[var(--rail-w)]' : 'w-60'}`}>{sidebar(true)}</aside>
      <div className="admin-drawer fixed inset-0 z-40 lg:hidden" data-open={mobile} aria-hidden={!mobile}>
        <div className="admin-drawer-scrim absolute inset-0 bg-ink/50" onClick={() => setMobile(false)} />
        <aside className="admin-drawer-panel relative h-full w-64" aria-label="Admin menu">{sidebar(false)}<button className="absolute right-2 top-4 rounded-md p-1 text-white hover:bg-white/10" onClick={() => setMobile(false)} aria-label="Close menu" tabIndex={mobile ? 0 : -1}><X className="h-5 w-5" /></button></aside>
      </div>

      <div data-sidebar-collapsed={collapsed} className={`admin-content ${collapsed ? 'lg:pl-[var(--rail-w)]' : 'lg:pl-60'}`}>
        <header className="admin-topbar sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur">
          <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <div className="hidden min-w-0 flex-1 sm:block"><Breadcrumbs /></div>
          {can('registrations') && (
            <form className="relative ml-auto w-full max-w-xs" onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate(`/admin/registrations?q=${encodeURIComponent(q.trim())}`); }}>
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input className="input pl-9" placeholder="Search participants…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search participants by name, email or ID" />
            </form>
          )}
          <ThemeSwitch theme={theme} onToggle={toggle} />
          <div className="relative" ref={bellRef}>
            <button className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100" onClick={() => setBell(!bell)} aria-label="Notifications" aria-expanded={bell}>
              <Bell className="h-5 w-5" />
              {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
            </button>
            {(
              <div className="admin-pop absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl" data-open={bell} aria-hidden={!bell}>
                {unread > 0 ? <p className="mb-2">You have <b>{unread}</b> unread message{unread > 1 ? 's' : ''}.</p> : <p className="mb-2 text-slate-500">You’re all caught up.</p>}
                {can('messages') && <Link to="/admin/messages" className="font-semibold text-azure" onClick={() => setBell(false)}>Open inbox</Link>}
              </div>
            )}
          </div>
          <div className="relative" ref={menuRef}>
            <button className="flex items-center gap-2 rounded-full p-1 hover:bg-slate-100" onClick={() => setMenu(!menu)} aria-label="Profile menu" aria-expanded={menu}>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-azure text-xs font-bold text-white">{initials(user.name)}</span>
            </button>
            {(
              <div className="admin-pop absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl" data-open={menu} aria-hidden={!menu}>
                <div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-sm font-bold">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p><p className="mt-1 text-xs font-semibold text-azure">{label(user.role)}</p></div>
                <button className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50" onClick={() => { setMenu(false); setPw(true); }}><KeyRound className="h-4 w-4" />Change password</button>
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50" onClick={async () => { await logout(); navigate('/admin/login'); }}><LogOut className="h-4 w-4" />Log out</button>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          <motion.div key={pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
      <ChangePassword open={pw} onClose={() => setPw(false)} />
      {unlocking && <Unlock name={user.name} onDone={unlocked} />}
    </div>
  );
}

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="font-display text-2xl font-extrabold">{title}</h1>{subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

export function Guard({ perm, children }) {
  const { can } = useAuth();
  // No dashboard (e.g. a Custom role): open the first section this person can use instead of a dead end
  if (perm === 'dashboard' && !can(perm)) { const first = NAV.find((n) => n.perm !== 'dashboard' && can(n.perm)); if (first) return <Navigate to={first.to} replace />; }
  if (!can(perm)) return <div className="card p-8 text-center"><p className="font-display text-lg font-bold">No access</p><p className="mt-1 text-sm text-slate-500">Your role doesn’t include this section. Ask a Super Admin if you need it.</p></div>;
  return children;
}
