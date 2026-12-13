import { useState, type ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useStore } from './data/store';
import { Shell } from './components/Shell';
import { ErrorBoundary } from './components/ErrorBoundary';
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
import Consent from './pages/Consent';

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
  const { user, status, cloud } = useStore();
  if (cloud && status !== 'ready') return <CloudGate />;
  if (!user) return <SignIn />;
  const routes = user === 'ryan' ? RYAN : CEDRIC;
  return (
    <Routes>
      {routes.map(([path, title, Page]) => (
        <Route key={path} path={path} element={<Shell title={title}><ErrorBoundary key={path}><Page /></ErrorBoundary></Shell>} />
      ))}
      <Route path="/oauth/consent" element={<Consent />} />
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

function Brand() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Mark size={40} />
      <span className="wordmark" style={{ color: 'var(--forest)' }}>bright <span>onboarding</span> HQ</span>
    </div>
  );
}

/** Cloud sign-in: an emailed link, no passwords. Only emails on the members list get in. */
function CloudGate() {
  const { status, email, sendLink, verifyCode, signOut, reload } = useStore();
  const [code, setCode] = useState('');
  const [addr, setAddr] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'loading') return <div className="signin"><div className="card"><Brand /><p>Loading your business…</p></div></div>;
  if (status === 'error') return <div className="signin"><div className="card"><Brand /><h1 style={{ fontSize: 26 }}>Couldn’t reach the database</h1><p className="small">Check your connection and try again.</p><button type="button" className="btn primary" onClick={reload}>Try again</button></div></div>;
  if (status === 'notMember') return (
    <div className="signin"><div className="card"><Brand />
      <h1 style={{ fontSize: 26 }}>This email isn’t on the team</h1>
      <p className="small">{email} signed in, but it isn’t set up for Bright Onboarding HQ. Ask Cedric to add it in Settings › Partner access.</p>
      <button type="button" className="btn" onClick={signOut}>Use a different email</button>
    </div></div>
  );
  return (
    <div className="signin">
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(null);
        const error = await sendLink(addr); setBusy(false);
        if (error) setErr(error); else { setSent(true); setCode(''); }
      }}>
        <Brand />
        {sent ? (<>
          <h1 style={{ fontSize: 26 }}>Enter your code</h1>
          <p>We emailed a sign-in code to <strong>{addr}</strong>.</p>
          <label className="field"><span>Code</span>
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={10} value={code} autoFocus
              onChange={(e) => setCode(e.target.value)} placeholder="123456" style={{ fontSize: 24, letterSpacing: '0.2em', textAlign: 'center' }} />
          </label>
          {err && <p className="small" style={{ color: 'var(--danger)' }}>{err}</p>}
          <button type="button" className="btn primary" disabled={busy || code.replace(/\s/g, '').length < 6} onClick={async () => {
            setBusy(true); setErr(null);
            const error = await verifyCode(addr, code); setBusy(false);
            if (error) setErr(error);
          }}>{busy ? 'Checking…' : 'Sign in'}</button>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="btn ghost sm" disabled={busy}>Send a new code</button>
            <button type="button" className="btn ghost sm" onClick={() => { setSent(false); setCode(''); setErr(null); }}>Use a different email</button>
          </div>
        </>) : (<>
          <h1 style={{ fontSize: 28 }}>Sign in</h1>
          <label className="field"><span>Email</span><input type="email" autoComplete="email" required value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="you@example.com" /></label>
          {err && <p className="small" style={{ color: 'var(--danger)' }}>{err}</p>}
          <button type="submit" className="btn primary" disabled={busy || !addr}>{busy ? 'Sending…' : 'Email me a sign-in code'}</button>
          <p className="small muted">No password needed. Works in the home-screen app too. Only Cedric and Ryan can get in.</p>
        </>)}
      </form>
    </div>
  );
}
