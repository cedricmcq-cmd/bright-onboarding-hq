import { useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store';
import { Icon, Mark } from './Icon';
import { Modal } from './ui';

type NavItem = { to: string; icon: string; label: string } | { group: string };

const CEDRIC_NAV: NavItem[] = [
  { to: '/', icon: 'home', label: 'Home' },
  { group: 'Sell' },
  { to: '/leads', icon: 'leads', label: 'Leads' },
  { to: '/proposals', icon: 'proposals', label: 'Proposals & quotes' },
  { to: '/prices', icon: 'tag', label: 'Price book' },
  { to: '/marketing', icon: 'mega', label: 'Marketing' },
  { group: 'Deliver' },
  { to: '/clients', icon: 'locker', label: 'Client lockers' },
  { to: '/projects', icon: 'projects', label: 'Projects & logins' },
  { to: '/support', icon: 'support', label: 'Support' },
  { to: '/time', icon: 'clock', label: 'Time & capacity' },
  { group: 'Run' },
  { to: '/billing', icon: 'dollar', label: 'Billing & finance' },
  { to: '/files', icon: 'folder', label: 'Files & templates' },
  { to: '/settings', icon: 'gear', label: 'Settings' },
];
const RYAN_NAV: NavItem[] = [
  { to: '/', icon: 'home', label: 'Home' },
  { to: '/leads', icon: 'leads', label: 'My deals' },
  { to: '/clients', icon: 'locker', label: 'Shared files' },
  { to: '/billing', icon: 'dollar', label: 'Billing with Cedric' },
];
const CEDRIC_TABS = [
  { to: '/', icon: 'home', label: 'Today' },
  { to: '/leads', icon: 'leads', label: 'Leads' },
  { to: '/support', icon: 'support', label: 'Support' },
  { to: '/clients', icon: 'folder', label: 'Files' },
  { to: '/projects', icon: 'projects', label: 'Logins' },
];
const RYAN_TABS = [
  { to: '/', icon: 'home', label: 'Home' },
  { to: '/leads', icon: 'leads', label: 'Deals' },
  { to: '/clients', icon: 'folder', label: 'Files' },
  { to: '/billing', icon: 'dollar', label: 'Billing' },
];

export function Shell({ title, children }: { title: string; children: ReactNode }) {
  const { user, signOut, cloud } = useStore();
  const nav = user === 'ryan' ? RYAN_NAV : CEDRIC_NAV;
  const tabs = user === 'ryan' ? RYAN_TABS : CEDRIC_TABS;
  const [quick, setQuick] = useState(false);
  const name = user === 'ryan' ? 'Ryan Giddings' : 'Cedric';

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Main">
        <Link to="/" className="brand"><Mark /><span className="wordmark">bright <span>onboarding</span></span></Link>
        <div className="nav">
          {nav.map((n, i) => 'group' in n
            ? <div key={i} className="nav-group">{n.group}</div>
            : <NavLink key={n.to} to={n.to} end={n.to === '/'}><Icon name={n.icon} />{n.label}</NavLink>)}
        </div>
        <div className="sidebar-foot">
          <div className="row"><Icon name="cloud" size={18} />{cloud ? 'Synced to the cloud' : 'Sample data on this device'}</div>
          <div className="row"><Icon name="phone" size={18} />Add to your phone’s home screen</div>
          <div className="me">
            <span className="badge sm person">{name[0]}</span>
            <div style={{ lineHeight: 1.35 }}><div style={{ fontWeight: 600, color: '#f6f5f0' }}>{name}</div><div>{user === 'ryan' ? 'hi5 Design' : 'Bright Onboarding'}</div></div>
            <button type="button" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </nav>

      <main className="main">
        <header className="m-header">
          <Mark size={30} />
          <h1>{title}</h1>
          <button type="button" className="badge sm person" style={{ border: 'none', cursor: 'pointer' }} onClick={signOut} aria-label={`Signed in as ${name}. Sign out`}>{name[0]}</button>
        </header>
        <div className="page">{children}</div>
      </main>

      {user === 'cedric' && (
        <button type="button" className="fab" aria-label="Quick add" onClick={() => setQuick(true)}><Icon name="plus" size={26} stroke={2.4} /></button>
      )}
      <nav className="tabbar" aria-label="App sections" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => <NavLink key={t.to} to={t.to} end={t.to === '/'}><Icon name={t.icon} size={22} />{t.label}</NavLink>)}
      </nav>
      {quick && <QuickAdd onClose={() => setQuick(false)} />}
    </div>
  );
}

export function QuickAdd({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const go = (to: string) => { onClose(); navigate(to); };
  const items = [
    { to: '/leads?new=1', icon: 'leads', label: 'Lead' },
    { to: '/support?new=1', icon: 'support', label: 'Support promise' },
    { to: '/time?new=1', icon: 'clock', label: 'Time entry' },
    { to: '/billing?tab=expenses&new=1', icon: 'dollar', label: 'Expense or receipt' },
    { to: '/clients?upload=1', icon: 'upload', label: 'File for a client' },
  ];
  return (
    <Modal title="Quick add" onClose={onClose} actions={<button className="btn ghost" type="button" onClick={onClose}>Cancel</button>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((i) => (
          <button key={i.to} type="button" className="select-card" onClick={() => go(i.to)}>
            <Icon name={i.icon} /><span className="strong">{i.label}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

export function TopBar({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <div className="topbar">
      <div><h1>{title}</h1><p className="sub">{sub}</p></div>
      <div className="topbar-actions"><GlobalSearch />{children}</div>
    </div>
  );
}

function GlobalSearch() {
  const { db, user } = useStore();
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const visible = user === 'ryan' ? new Set(db.clients.filter((c) => c.sharedWithRyan).map((c) => c.id)) : null;
    const ok = (clientId: string) => !visible || visible.has(clientId);
    const out: { to: string; label: string; kind: string }[] = [];
    db.clients.filter((c) => ok(c.id) && c.name.toLowerCase().includes(s)).forEach((c) => out.push({ to: `/clients?c=${c.id}`, label: c.name, kind: 'Client locker' }));
    db.files.filter((f) => ok(f.clientId) && f.name.toLowerCase().includes(s)).forEach((f) => out.push({ to: `/clients?c=${f.clientId}`, label: f.name, kind: 'File' }));
    if (user === 'cedric') {
      db.projects.forEach((p) => p.tools.filter((t) => t.name.toLowerCase().includes(s)).forEach((t) => out.push({ to: `/projects?p=${p.id}`, label: `${t.name} · ${p.name}`, kind: 'Login' })));
      db.promises.filter((p) => p.what.toLowerCase().includes(s)).forEach((p) => out.push({ to: '/support', label: p.what, kind: 'Promise' }));
    }
    return out.slice(0, 8);
  }, [q, db, user]);

  return (
    <label className="search">
      <Icon name="search" size={18} />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients, files, tools" aria-label="Search" />
      {results.length > 0 && (
        <div className="search-results">
          {results.map((r, i) => (
            <Link key={i} to={r.to} onClick={() => setQ('')}><div className="strong">{r.label}</div><div className="tiny muted">{r.kind}</div></Link>
          ))}
        </div>
      )}
    </label>
  );
}
