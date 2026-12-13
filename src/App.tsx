import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useStore } from './data/store';
import { Shell } from './components/Shell';
import { Mark } from './components/Icon';
import Home from './pages/Home';
import RyanHome from './pages/RyanHome';
import Leads from './pages/Leads';
import Proposals from './pages/Proposals';
import Prices from './pages/Prices';
import Marketing from './pages/Marketing';
import Clients from './pages/Clients';
import Projects from './pages/Projects';
import Support from './pages/Support';
import Time from './pages/Time';
import Billing from './pages/Billing';
import Files from './pages/Files';
import Settings from './pages/Settings';

const CEDRIC: [string, string, () => ReactElement][] = [
  ['/', 'Today', Home],
  ['/leads', 'Leads', Leads],
  ['/proposals', 'Proposals', Proposals],
  ['/prices', 'Price book', Prices],
  ['/marketing', 'Marketing', Marketing],
  ['/clients', 'Files', Clients],
  ['/projects', 'Logins', Projects],
  ['/support', 'Support', Support],
  ['/time', 'Time', Time],
  ['/billing', 'Billing', Billing],
  ['/files', 'Templates', Files],
  ['/settings', 'Settings', Settings],
];
// Ryan only gets his deals, the client lockers shared with him, and Billing with Cedric.
const RYAN: [string, string, () => ReactElement][] = [
  ['/', 'Home', RyanHome],
  ['/leads', 'My deals', Leads],
  ['/clients', 'Shared files', Clients],
  ['/billing', 'Billing', Billing],
];

export default function App() {
  const { user } = useStore();
  if (!user) return <SignIn />;
  const routes = user === 'ryan' ? RYAN : CEDRIC;
  return (
    <Routes>
      {routes.map(([path, title, Page]) => (
        <Route key={path} path={path} element={<Shell title={title}><Page /></Shell>} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function SignIn() {
  const { signIn } = useStore();
  return (
    <div className="signin">
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Mark size={40} />
          <span className="wordmark" style={{ color: 'var(--forest)' }}>bright <span>onboarding</span> HQ</span>
        </div>
        <h1 style={{ fontSize: 28 }}>Who’s signing in?</h1>
        <button type="button" className="btn primary" onClick={() => signIn('cedric')}>Cedric · full access</button>
        <button type="button" className="btn" onClick={() => signIn('ryan')}>Ryan · deals, shared files, billing</button>
        <p className="small muted">Sample sign-in while the app runs on sample data. Real accounts come with Supabase sign-in on cedric@brightonboarding.ca.</p>
      </div>
    </div>
  );
}
