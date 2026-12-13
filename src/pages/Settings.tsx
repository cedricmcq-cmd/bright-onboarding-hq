import { useEffect, useState } from 'react';
import { useStore } from '../data/store';
import { getPartnerEmail, setPartnerEmail } from '../data/cloud';
import type { BusinessSettings } from '../data/types';
import { TopBar } from '../components/Shell';
import { Field, Pill, Switch } from '../components/ui';
import { Icon } from '../components/Icon';

export default function Settings() {
  const { db, update, reset, toast, cloud, email } = useStore();
  const [partner, setPartner] = useState('');
  const [savedPartner, setSavedPartner] = useState('');
  useEffect(() => { if (cloud) getPartnerEmail().then((e) => { setPartner(e); setSavedPartner(e); }); }, [cloud]);
  const s = db.settings;
  const set = <K extends keyof BusinessSettings>(k: K, v: BusinessSettings[K]) => update((db) => { db.settings[k] = v; });
  const shared = db.clients.filter((c) => c.sharedWithRyan);

  return (
    <>
      <TopBar title="Settings" sub="Your business details, connected accounts, partner access and backups" />
      <div className="row-wrap">
        <section className="card grow-1" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2>Business details</h2>
          <div className="form-grid">
            <Field label="Business name"><input value={s.name} onChange={(e) => set('name', e.target.value)} /></Field>
            <Field label="Website"><input value={s.website} onChange={(e) => set('website', e.target.value)} /></Field>
            <Field label="Business email"><input type="email" value={s.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="HST number"><input value={s.hst} placeholder="Add your HST number" onChange={(e) => set('hst', e.target.value)} /></Field>
            <Field label="Payment terms"><input value={s.terms} onChange={(e) => set('terms', e.target.value)} /></Field>
            <Field label="Target hourly rate ($)"><input type="number" inputMode="decimal" value={s.targetRate} onChange={(e) => set('targetRate', Number(e.target.value) || 0)} /></Field>
          </div>
        </section>
        <section className="card grow-1">
          <h2>Business accounts</h2>
          <div className="note" style={{ margin: '12px 0 6px' }}><Icon name="lock" /><span>Every business tool connects to <strong>{s.email}</strong>, kept apart from client accounts.</span></div>
          {[
            ['Zoho Mail', 'Business email', 'Connected'],
            ['Supabase', 'This app’s database, sign-in and file storage', cloud ? 'Connected' : 'Not connected'],
            ['Netlify', 'Hosting for this app and client sites', 'Next step · move from Gmail'],
            ['GitHub', 'Code for this app and client sites', 'Connected'],
            ['Payments', 'Card and e-transfer for invoices', 'Choose a provider'],
          ].map(([n, u, st]) => (
            <div key={n} className="list-row wrap"><div style={{ flex: '1 1 200px' }}><div className="strong">{n}</div><div className="small muted">{u}</div></div><Pill kind={st === 'Connected' ? 'forest' : 'neutral'}>{st}</Pill></div>
          ))}
        </section>
      </div>
      <div className="row-wrap">
        <section className="card grow-1">
          <h2>Partner access</h2>
          <div className="list-row" style={{ marginTop: 8 }}><span className="badge person">RG</span><div className="body"><div className="strong">Ryan Giddings · hi5 Design</div><div className="small muted">Sees his deals, Billing with Cedric, and {shared.length} shared client lockers. Can’t see your invoices or other clients.</div></div></div>
          {cloud && (
            <form style={{ display: 'flex', gap: 8, margin: '6px 0 10px', flexWrap: 'wrap' }} onSubmit={async (e) => {
              e.preventDefault();
              const err = await setPartnerEmail(partner);
              if (err) toast('Couldn’t save: ' + err); else { setSavedPartner(partner.trim().toLowerCase()); toast(partner ? 'Ryan can sign in now' : 'Partner access removed'); }
            }}>
              <input className="input" style={{ flex: '1 1 220px' }} type="email" value={partner} onChange={(e) => setPartner(e.target.value)} placeholder="Ryan’s email address" aria-label="Ryan’s sign-in email" />
              <button type="submit" className="btn primary" disabled={partner.trim().toLowerCase() === savedPartner}>Save</button>
            </form>
          )}
          <p className="small muted">Share or unshare a client from its locker.</p>
        </section>
        <section className="card grow-1">
          <h2>Phone notifications</h2>
          {Object.entries(s.notify).map(([k, v]) => (
            <div key={k} className="list-row"><span className="body">{k}</span><Switch on={v} label={k} onChange={(nv) => update((db) => { db.settings.notify[k] = nv; })} /></div>
          ))}
        </section>
        <section className="card grow-1" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2>Data</h2>
          {cloud
            ? <p className="small">Saved to the cloud and synced across every device. Signed in as <strong>{email}</strong>.</p>
            : <p className="small">Running on sample data saved in this browser only.</p>}
          <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
            a.download = 'bright-onboarding-hq-export.json'; a.click();
          }}><Icon name="download" size={18} />Export all data</button>
          {!cloud && <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { if (window.confirm('Replace everything with the sample data?')) { reset(); toast('Sample data restored'); } }}>Reset to sample data</button>}
        </section>
      </div>
    </>
  );
}
