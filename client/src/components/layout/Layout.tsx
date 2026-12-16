import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Bookmark, Compass, LayoutDashboard, Lightbulb, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, Users, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { get } from '../../api/client';
import { Avatar } from '../common/ui';
import { Logo } from '../common/Logo';
import { NoticeList } from '../notifications/NoticeList';
import type { Notice, Page } from '../../types';

const NAV = [
  ['/dashboard', 'Dashboard', LayoutDashboard], ['/explore', 'Explore', Compass], ['/my-ideas', 'My Ideas', Lightbulb],
  ['/collaborations', 'Collaborations', Users], ['/bookmarks', 'Bookmarks', Bookmark], ['/notifications', 'Notifications', Bell],
] as const;

function SideNav({ collapsed }: { collapsed: boolean }) {
  const { user, signOut } = useAuth();
  const item = ({ isActive }: { isActive: boolean }) => `flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-accent-light text-accent-dark' : 'text-muted hover:bg-accent-faint hover:text-accent'}`;
  const text = (t: string) => <span className={collapsed ? 'sr-only' : 'truncate'}>{t}</span>;
  return (
    <div className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map(([to, name, Icon]) => <NavLink key={to} to={to} className={item} title={name}><Icon size={19} className="shrink-0" />{text(name)}</NavLink>)}
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t border-line pt-3">
        <NavLink to={`/profile/${user!.username}`} className={item} title="Profile"><Avatar person={user!} size={24} />{text(user!.fullName)}</NavLink>
        <NavLink to="/settings" className={item} title="Settings"><Settings size={19} />{text('Settings')}</NavLink>
        <button type="button" className={item({ isActive: false })} onClick={signOut} title="Logout"><LogOut size={19} />{text('Logout')}</button>
      </div>
    </div>
  );
}

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', click); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', click); document.removeEventListener('keydown', key); };
  }, [open, close]);
  return ref;
}

function Menus() {
  const { user, signOut } = useAuth();
  const [menu, setMenu] = useState<'bell' | 'user' | null>(null);
  const ref = useDismiss(menu !== null, () => setMenu(null));
  const { data } = useQuery({ queryKey: ['notifications', 'recent'], queryFn: () => get<Page<Notice> & { unread: number }>('/notifications'), refetchInterval: 60000 });
  const panel = 'card absolute top-14 z-30 p-2 shadow-lift right-3';
  return (
    <div ref={ref} className="flex items-center gap-1">
      <button type="button" className="icon-btn relative" aria-label={`Notifications, ${data?.unread ?? 0} unread`} aria-expanded={menu === 'bell'} onClick={() => setMenu(menu === 'bell' ? null : 'bell')}>
        <Bell size={20} />
        {!!data?.unread && <span className="absolute right-1 top-1 min-w-[1.1rem] rounded-full bg-accent px-1 text-[10px] font-bold leading-[1.1rem] text-white">{data.unread > 99 ? '99+' : data.unread}</span>}
      </button>
      <button type="button" aria-label="Account menu" aria-expanded={menu === 'user'} className="rounded-full" onClick={() => setMenu(menu === 'user' ? null : 'user')}><Avatar person={user!} /></button>
      {menu === 'bell' && (
        <div className={`${panel} w-[min(22rem,calc(100vw-1.5rem))]`}>
          <div className="max-h-96 overflow-y-auto">
            {data?.items.length ? <NoticeList items={data.items.slice(0, 6)} onOpen={() => setMenu(null)} /> : <p className="p-4 text-center text-sm text-muted">No notifications yet.</p>}
          </div>
          <Link to="/notifications" onClick={() => setMenu(null)} className="link block border-t border-line pt-2 text-center text-sm">View all notifications</Link>
        </div>
      )}
      {menu === 'user' && (
        <div className={`${panel} w-56 text-sm`} onClick={() => setMenu(null)}>
          <p className="px-3 py-2 text-muted">@{user!.username}</p>
          <Link className="block rounded-lg px-3 py-2 hover:bg-accent-faint" to={`/profile/${user!.username}`}>Profile</Link>
          <Link className="block rounded-lg px-3 py-2 hover:bg-accent-faint" to="/settings">Settings</Link>
          <button type="button" className="block w-full rounded-lg px-3 py-2 text-left hover:bg-accent-faint" onClick={signOut}>Logout</button>
        </div>
      )}
    </div>
  );
}

function SearchBar() {
  const navigate = useNavigate();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
  };
  return (
    <form role="search" onSubmit={submit} className="relative min-w-0 flex-1 sm:max-w-md">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input name="q" type="search" aria-label="Search ThinkNest" placeholder="Search" className="input !py-2 !pl-9" />
    </form>
  );
}

function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('tn-sidebar') === '1'; } catch { return false; } });
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  useEffect(() => { setDrawer(false); }, [location.pathname]);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem('tn-sidebar', c ? '0' : '1'); } catch { /* storage unavailable */ } return !c; });
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-white/95 px-3 backdrop-blur sm:gap-4 sm:px-5">
        <button type="button" className="icon-btn lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={21} /></button>
        <Link to="/dashboard" className="hidden shrink-0 sm:block lg:w-52"><Logo /></Link>
        <SearchBar />
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
          <Link to="/ideas/new" className="btn btn-primary !px-3" aria-label="Create Idea"><Plus size={17} /><span className="hidden md:inline">Create Idea</span></Link>
          <Menus />
        </div>
      </header>
      <div className="flex">
        <aside className={`sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 flex-col border-r border-line lg:flex ${collapsed ? 'w-[4.5rem]' : 'w-60'}`}>
          <div className="min-h-0 flex-1"><SideNav collapsed={collapsed} /></div>
          <button type="button" className="icon-btn m-3" onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        </aside>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/30" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-64 max-w-[85vw] flex-col bg-white shadow-lift">
              <div className="flex items-center justify-between border-b border-line px-4 py-3"><Logo /><button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={19} /></button></div>
              <div className="min-h-0 flex-1"><SideNav collapsed={false} /></div>
            </aside>
          </div>
        )}
        <main className="min-w-0 flex-1"><div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8"><Outlet /></div></main>
      </div>
    </div>
  );
}

export function PublicHeader() {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
        <Link to={user ? '/dashboard' : '/'} className="shrink-0"><span className="min-[400px]:hidden"><Logo compact /></span><span className="hidden min-[400px]:block"><Logo /></span></Link>
        <nav className="flex gap-3 text-sm font-medium text-muted sm:gap-5">
          <NavLink to="/explore" className="hover:text-accent">Explore</NavLink>
          <NavLink to="/about" className="hidden hover:text-accent sm:block">About</NavLink>
        </nav>
        <div className="ml-auto flex shrink-0 gap-2">
          {user ? <Link to="/dashboard" className="btn btn-primary">Dashboard</Link> : <>
            <Link to="/login" className="btn btn-outline !px-3">Log in</Link>
            <Link to="/signup" className="btn btn-primary !px-3">Sign up</Link>
          </>}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const contact = import.meta.env.VITE_CONTACT_EMAIL;
  const github = import.meta.env.VITE_GITHUB_URL;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6">
        <Logo />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/about" className="hover:text-accent">About ThinkNest</Link>
          <Link to="/explore" className="hover:text-accent">Explore</Link>
          <Link to="/terms" className="hover:text-accent">Terms of Service</Link>
          <Link to="/privacy" className="hover:text-accent">Privacy Policy</Link>
          {contact && <a href={`mailto:${contact}`} className="hover:text-accent">Contact</a>}
          {github && <a href={github} className="hover:text-accent" rel="noreferrer" target="_blank">GitHub</a>}
        </nav>
      </div>
    </footer>
  );
}

/** Signed-in people always get the app shell; visitors get the public header and footer. */
export function Shell() {
  const { user } = useAuth();
  if (user) return <AppLayout />;
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"><Outlet /></main>
      <Footer />
    </div>
  );
}
