import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../data/cloud';
import { useStore } from '../data/store';
import { Mark } from '../components/Icon';

type Details = { authorization_id: string; client: { name?: string; uri?: string }; scope?: string; redirect_uri?: string };

/**
 * Shown when an AI tool (e.g. Claude) asks to connect to Bright Onboarding HQ.
 * Supabase's OAuth server sends the person here with ?authorization_id=…
 * They're already signed in by the time this renders (the app's sign-in gate runs first).
 */
export default function Consent() {
  const { email, user } = useStore();
  const [params] = useSearchParams();
  const id = params.get('authorization_id') ?? '';
  const [details, setDetails] = useState<Details | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase || !id) { setErr('This approval link is missing its request. Start the connection again from Claude.'); return; }
    supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (error || !data) { setErr(error?.message ?? 'Couldn’t read this request.'); return; }
      if ('redirect_url' in data && !('authorization_id' in data)) { window.location.href = data.redirect_url; return; }
      setDetails(data as unknown as Details);
    });
  }, [id]);

  const decide = async (approve: boolean) => {
    if (!supabase) return;
    setBusy(true);
    const fn = approve ? supabase.auth.oauth.approveAuthorization : supabase.auth.oauth.denyAuthorization;
    const { data, error } = await fn.call(supabase.auth.oauth, id, { skipBrowserRedirect: true });
    if (error || !data) { setBusy(false); setErr(error?.message ?? 'Something went wrong.'); return; }
    window.location.href = data.redirect_url;
  };

  const app = details?.client?.name || 'An app';
  return (
    <div className="signin">
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Mark size={40} /><span className="wordmark" style={{ color: 'var(--forest)' }}>bright <span>onboarding</span> HQ</span></div>
        {err ? (<><h1 style={{ fontSize: 26 }}>Can’t connect</h1><p className="small">{err}</p><a className="btn" href="/">Go to the app</a></>) :
          !details ? <p>Loading the request…</p> : (<>
            <h1 style={{ fontSize: 26 }}>Allow {app} to use your Bright Onboarding HQ?</h1>
            <p className="small">Signed in as <strong>{email}</strong>{user === 'ryan' ? ' (partner access)' : ''}.</p>
            <div className="note" style={{ flexDirection: 'column', gap: 6 }}>
              <strong>It will be able to:</strong>
              <span>• Look up clients, leads, promises, invoices, time and files</span>
              <span>• Add and update leads, promises, time, expenses, invoice drafts, proposals and partner deals</span>
              <span>• Save files and links to client lockers, and get download links</span>
              <span>• It can’t delete anything, and it only sees what you can see</span>
            </div>
            {details.client?.uri && <p className="tiny muted">App website: {details.client.uri}</p>}
            <button type="button" className="btn primary" disabled={busy} onClick={() => decide(true)}>Allow</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => decide(false)}>Don’t allow</button>
            <p className="tiny muted">You can remove access later by disconnecting it in Claude.</p>
          </>)}
      </div>
    </div>
  );
}
