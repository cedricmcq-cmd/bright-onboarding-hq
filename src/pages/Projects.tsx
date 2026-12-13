import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { uid, useClientLookup, useStore } from '../data/store';
import type { ToolLogin, ToolOwner } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, Field, Modal, Pill } from '../components/ui';
import { Icon } from '../components/Icon';

const STEPS = ['Discovery', 'Design', 'Build', 'Launch'];
const ownerKind = (o: ToolOwner) => (o === 'Bright Onboarding' ? 'forest' : o === 'Client' ? 'client' : 'neutral');

export default function Projects() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const [params, setParams] = useSearchParams();
  const sel = db.projects.find((p) => p.id === params.get('p')) ?? db.projects[0];
  const [adding, setAdding] = useState(false);
  const [newProject, setNewProject] = useState(false);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast('Sign-in copied'); } catch { toast('Couldn’t copy on this device'); }
  };

  return (
    <>
      <TopBar title="Projects & logins" sub="What each build runs on, and which account to sign in with. Passwords stay in your password manager.">
        <button type="button" className="btn primary" onClick={() => setNewProject(true)}><Icon name="plus" size={18} stroke={2.2} />Add project</button>
      </TopBar>
      {db.projects.length === 0 && <p className="empty">No projects yet. Add one to start tracking its tools and logins.</p>}
      <div className="mob-only">
        <div className="seg scroll" role="group" aria-label="Project">
          {db.projects.map((p) => <button key={p.id} type="button" aria-pressed={p.id === sel?.id} onClick={() => setParams({ p: p.id }, { replace: true })}>{p.name}</button>)}
        </div>
      </div>
      <div className="row-wrap">
        <nav aria-label="Projects" className="desk-only stack" style={{ flex: '1 1 270px', gap: 10 }}>
          {db.projects.map((p) => (
            <button key={p.id} type="button" className="select-card" aria-pressed={p.id === sel?.id} onClick={() => setParams({ p: p.id }, { replace: true })}>
              <Badge client={client(p.clientId)} />
              <span style={{ flex: 1, minWidth: 0 }}><span className="strong" style={{ display: 'block' }}>{p.name}</span><span className="small muted">{p.status} · {p.tools.length} tools</span></span>
            </button>
          ))}
        </nav>
        {sel && (
          <section className="card grow-3" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div><div className="label">{client(sel.clientId).name}</div><h2 style={{ fontSize: 26, marginTop: 4 }}>{sel.name}</h2><div className="small muted" style={{ marginTop: 4 }}>{sel.note}</div></div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {!client(sel.clientId).own && <Link to={`/clients?c=${sel.clientId}`} className="btn ghost"><Icon name="locker" size={18} />Client locker</Link>}
                <button type="button" className="btn" onClick={() => setAdding(true)}><Icon name="plus" size={18} />Add tool</button>
              </div>
            </div>
            <div className="steps">
              {STEPS.map((s, i) => (
                <button key={s} type="button" onClick={() => update((db) => { db.projects.find((p) => p.id === sel.id)!.step = i + 1; })} style={{ all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }} aria-label={`Set stage to ${s}`}>
                  <div className="bar"><div style={{ width: i < sel.step ? '100%' : '0%' }} /></div>
                  <span className="small" style={{ fontWeight: i === sel.step - 1 ? 700 : 500, color: i === sel.step - 1 ? 'var(--forest)' : 'var(--muted)' }}>{s}</span>
                </button>
              ))}
            </div>
            <div>
              <div className="label" style={{ marginBottom: 4 }}>Tools &amp; logins</div>
              {sel.tools.map((t) => (
                <div key={t.id} className="list-row wrap">
                  <div style={{ flex: '1 1 200px', minWidth: 0 }}><div className="strong">{t.name}</div><div className="small muted">{t.purpose}</div></div>
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}><div className="tiny muted" style={{ fontWeight: 600 }}>Sign in with</div><div className="small" style={{ color: 'var(--forest)', overflowWrap: 'anywhere' }}>{t.signIn}</div></div>
                  <Pill kind={ownerKind(t.owner)}>{t.owner}</Pill>
                  <span className="tiny muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}><Icon name="lock" size={16} />Password manager</span>
                  <button type="button" className="icon-btn" aria-label={`Copy sign-in for ${t.name}`} onClick={() => copy(t.signIn)}><Icon name="copy" size={18} /></button>
                  {t.url && <a className="icon-btn" href={t.url} target="_blank" rel="noreferrer" aria-label={`Open ${t.name} sign-in page`}><Icon name="ext" size={18} /></a>}
                </div>
              ))}
            </div>
            <div className="note"><Icon name="lock" /><span>Business tools sign in with <strong>cedric@brightonboarding.ca</strong>. Anything the client owns stays on their account. No passwords are ever stored here.</span></div>
          </section>
        )}
      </div>
      {newProject && <AddProject onClose={() => setNewProject(false)} onSave={(id) => { setNewProject(false); setParams({ p: id }, { replace: true }); }} />}
      {adding && sel && <AddTool onClose={() => setAdding(false)} onSave={(t) => { update((db) => { db.projects.find((p) => p.id === sel.id)!.tools.push(t); }); toast('Tool added'); setAdding(false); }} />}
    </>
  );
}

function AddTool({ onClose, onSave }: { onClose: () => void; onSave: (t: ToolLogin) => void }) {
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [signIn, setSignIn] = useState('cedric@brightonboarding.ca');
  const [owner, setOwner] = useState<ToolOwner>('Bright Onboarding');
  const [url, setUrl] = useState('');
  return (
    <Modal title="Add a tool" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={!name} onClick={() => onSave({ id: uid(), name, purpose, signIn, owner, url })}>Save</button></>}>
      <div className="form-grid">
        <Field label="Tool"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Netlify, Supabase…" /></Field>
        <Field label="Used for"><input value={purpose} onChange={(e) => setPurpose(e.target.value)} /></Field>
        <Field label="Sign in with (no passwords)" full><input value={signIn} onChange={(e) => setSignIn(e.target.value)} /></Field>
        <Field label="Who owns it"><select value={owner} onChange={(e) => setOwner(e.target.value as ToolOwner)}><option>Bright Onboarding</option><option>Client</option><option>Shared</option></select></Field>
        <Field label="Sign-in page"><input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
      </div>
    </Modal>
  );
}

function AddProject({ onClose, onSave }: { onClose: () => void; onSave: (id: string) => void }) {
  const { db, update, toast } = useStore();
  const [clientId, setClientId] = useState(db.clients[0]?.id ?? '');
  const [name, setName] = useState('');
  return (
    <Modal title="Add a project" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!name || !clientId} onClick={() => { const id = uid(); update((db) => { db.projects.push({ id, clientId, name, status: 'Planning', step: 1, note: '', tools: [] }); }); toast('Project added'); onSave(id); }}>Save</button></>}>
      <div className="form-grid">
        <Field label="Client" full><select value={clientId} onChange={(e) => setClientId(e.target.value)}>{db.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Project name" full><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Water Elite website" /></Field>
      </div>
    </Modal>
  );
}
