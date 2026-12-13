import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { uid, useClientLookup, useStore, useVisibleClients } from '../data/store';
import { STAGES, type Deal, type Stage } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, Field, Modal, Pill, Seg } from '../components/ui';
import { Icon } from '../components/Icon';
import { daysFromToday, dueLabel, money, shortDate, todayISO } from '../lib/format';

export default function Leads() {
  const { db, update, user, toast } = useStore();
  const client = useClientLookup();
  const [params, setParams] = useSearchParams();
  const isRyan = user === 'ryan';
  const deals = db.deals.filter((d) => (isRyan ? d.owner === 'ryan' : true) && d.stage !== 'Lost');
  const [who, setWho] = useState<'all' | 'cedric' | 'ryan'>('all');
  const shown = deals.filter((d) => who === 'all' || d.owner === who);
  const [mobileStage, setMobileStage] = useState<Stage | 'All'>('All');
  const selId = params.get('d') ?? shown[0]?.id;
  const sel = deals.find((d) => d.id === selId);
  const adding = params.get('new') === '1';

  const pick = (id: string) => setParams({ d: id }, { replace: true });
  const patch = (id: string, fn: (d: Deal) => void) => update((db) => { const d = db.deals.find((x) => x.id === id); if (d) fn(d); });

  return (
    <>
      <TopBar title={isRyan ? 'My deals' : 'Leads'} sub={isRyan ? 'Deals you’re working on for Bright Onboarding' : 'Every conversation that could become work, from first idea to signed'}>
        <button type="button" className="btn primary" onClick={() => setParams({ new: '1' })}><Icon name="plus" size={18} stroke={2.2} />{isRyan ? 'Add deal' : 'Add lead'}</button>
      </TopBar>

      {!isRyan && (
        <Seg label="Whose deals" value={who} onChange={setWho} options={[{ value: 'all', label: `All ${deals.length}` }, { value: 'cedric', label: 'Mine' }, { value: 'ryan', label: 'Ryan’s' }]} />
      )}

      <div className="row-wrap">
        <div className="desk-only" style={{ flex: '1 1 100%', minWidth: 0 }}>
          <div className="kanban">
            {STAGES.map((s) => {
              const col = shown.filter((d) => d.stage === s);
              const total = col.reduce((a, d) => a + (d.value ?? 0), 0);
              return (
                <div key={s} className="col">
                  <div style={{ padding: '4px 4px 2px' }}><div className="strong" style={{ fontSize: 15 }}>{s} · {col.length}</div><div className="tiny muted">{total ? money(total) : '—'}</div></div>
                  {col.map((d) => dealCard(d, d.id === sel?.id, () => pick(d.id)))}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mob-only" style={{ width: '100%' }}>
          <Seg scroll label="Stage" value={mobileStage} onChange={setMobileStage} options={[{ value: 'All', label: 'All' }, ...STAGES.map((s) => ({ value: s, label: s }))]} />
          <div className="stack" style={{ marginTop: 12 }}>
            {shown.filter((d) => mobileStage === 'All' || d.stage === mobileStage).map((d) => (
              <div key={d.id} className="card" style={{ padding: 14 }}>
                <button type="button" onClick={() => pick(d.id)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center', width: '100%' }}>
                  <Badge client={client(d.clientId)} size="sm" />
                  <span style={{ flex: 1, minWidth: 0 }}><span className="strong" style={{ display: 'block' }}>{client(d.clientId).name}</span><span className="small muted">{d.stage} · {money(d.value)}</span></span>
                </button>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
                  <span className="small" style={{ flex: 1, background: 'var(--mist)', color: 'var(--mist-text)', borderRadius: 10, padding: '8px 10px' }}>{d.nextStep} · {dueLabel(d.nextDue)}</span>
                  <a className="icon-btn" href="tel:" aria-label={`Call ${client(d.clientId).name}`}><Icon name="call" /></a>
                  <a className="icon-btn" href="mailto:" aria-label={`Email ${client(d.clientId).name}`}><Icon name="mail" /></a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {sel && <DealDetail key={sel.id} d={sel} patch={patch} toast={toast} isRyan={isRyan} />}
      </div>

      {adding && <AddDeal onClose={() => setParams({})} owner={isRyan ? 'ryan' : 'cedric'} />}
    </>
  );

  function dealCard(d: Deal, on: boolean, onPick: () => void) {
    const late = d.nextDue != null && daysFromToday(d.nextDue) < 0;
    return (
      <button key={d.id} type="button" className="deal-card" aria-pressed={on} onClick={onPick}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Badge client={client(d.clientId)} size="sm" /><span className="strong" style={{ fontSize: 15, lineHeight: 1.25 }}>{client(d.clientId).name}</span></span>
        <span className="small">{d.title}{d.owner === 'ryan' && !isRyan ? ' · Ryan' : ''}</span>
        <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span className="strong">{money(d.value)}</span><span style={{ fontWeight: 600, color: late || dueLabel(d.nextDue) === 'Today' ? 'var(--danger)' : 'var(--muted)' }}>{dueLabel(d.nextDue)}</span></span>
      </button>
    );
  }
}

function DealDetail({ d, patch, toast, isRyan }: { d: Deal; patch: (id: string, fn: (d: Deal) => void) => void; toast: (m: string) => void; isRyan: boolean }) {
  const client = useClientLookup();
  const c = client(d.clientId);
  const [note, setNote] = useState('');
  return (
    <aside className="card grow-2" aria-label="Deal details" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <Badge client={c} size="lg" />
        <div><h2>{c.name}</h2><div className="muted">{d.title}{d.owner === 'ryan' ? ' · Ryan’s deal' : ''}</div></div>
      </div>
      <div className="kv">
        <label className="field"><span>Stage</span>
          <select value={d.stage} onChange={(e) => { const s = e.target.value as Stage; patch(d.id, (x) => { x.stage = s; x.log.unshift({ date: todayISO(), text: `Moved to ${s}` }); }); toast(`Moved to ${s}`); }}>
            {[...STAGES, 'Lost'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="field"><span>Pitched value</span>
          <input type="number" inputMode="decimal" value={d.value ?? ''} placeholder="TBD" onChange={(e) => patch(d.id, (x) => { x.value = e.target.value === '' ? null : Number(e.target.value); })} />
        </label>
        <div><div className="label">Source</div><div className="v small">{c.source || '—'}</div></div>
        <div><div className="label">Contact</div><div className="v small">{c.contact || '—'}</div></div>
      </div>
      <div className="note" style={{ flexDirection: 'column', gap: 8 }}>
        <div className="label" style={{ color: 'var(--mist-text)' }}>Next step</div>
        <div className="form-grid">
          <input className="input" value={d.nextStep} aria-label="Next step" onChange={(e) => patch(d.id, (x) => { x.nextStep = e.target.value; })} />
          <input className="input" type="date" value={d.nextDue ?? ''} aria-label="Next step due" onChange={(e) => patch(d.id, (x) => { x.nextDue = e.target.value || null; })} />
        </div>
      </div>
      {c.notes && <div><div className="label">Notes</div><p className="small" style={{ marginTop: 6 }}>{c.notes}</p></div>}
      <div>
        <div className="label">Activity</div>
        <form style={{ display: 'flex', gap: 8, margin: '8px 0' }} onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; patch(d.id, (x) => { x.log.unshift({ date: todayISO(), text: note.trim() }); }); setNote(''); toast('Activity logged'); }}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called, emailed, met…" aria-label="Log activity" />
          <button type="submit" className="btn primary">Log</button>
        </form>
        {d.log.map((a, i) => <div key={i} className="list-row small"><span className="muted" style={{ width: 60, fontWeight: 600 }}>{shortDate(a.date)}</span><span>{a.text}</span></div>)}
      </div>
      {d.stage === 'Won' && (
        <Link to={`/billing?tab=ryan&new=1&client=${encodeURIComponent(c.name)}&pitched=${d.value ?? ''}`} className="btn">
          <Icon name="dollar" size={18} />Record a payment for {isRyan ? 'billing with Cedric' : 'billing with Ryan'}
        </Link>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link to={`/clients?c=${c.id}`} className="btn ghost"><Icon name="locker" size={18} />Client locker</Link>
        {!isRyan && <Link to={`/proposals?client=${c.id}`} className="btn ghost"><Icon name="proposals" size={18} />Proposals</Link>}
      </div>
      <Pill kind="neutral">{d.owner === 'ryan' ? 'Ryan’s deal' : 'Your deal'}</Pill>
    </aside>
  );
}

function AddDeal({ onClose, owner }: { onClose: () => void; owner: 'cedric' | 'ryan' }) {
  const { update, toast } = useStore();
  const clients = useVisibleClients().filter((c) => !c.own);
  const [clientId, setClientId] = useState(clients[0]?.id ?? '__new');
  const [newName, setNewName] = useState('');
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('');
  const [stage, setStage] = useState<Stage>('Idea');
  const [next, setNext] = useState('');
  const [due, setDue] = useState('');
  const save = () => {
    if (clientId === '__new' && !newName.trim()) return;
    update((db) => {
      let cid = clientId;
      if (cid === '__new') {
        cid = uid();
        const name = newName.trim();
        db.clients.push({ id: cid, name, initials: name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), contact: '', source: owner === 'ryan' ? 'Ryan' : '', notes: '', sharedWithRyan: owner === 'ryan' });
      }
      db.deals.push({ id: uid(), clientId: cid, title: title || 'New project', stage, value: value ? Number(value) : null, owner, nextStep: next || 'Decide next step', nextDue: due || null, log: [{ date: todayISO(), text: 'Added' }] });
    });
    toast('Saved');
    onClose();
  };
  return (
    <Modal title={owner === 'ryan' ? 'Add a deal' : 'Add a lead'} onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Client" full>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)}>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="__new">+ New client…</option>
          </select>
        </Field>
        {clientId === '__new' && <Field label="New client name" full><input value={newName} onChange={(e) => setNewName(e.target.value)} /></Field>}
        <Field label="What they want" full><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Website redesign, booking app…" /></Field>
        <Field label="Pitched value ($)"><input type="number" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="TBD" /></Field>
        <Field label="Stage"><select value={stage} onChange={(e) => setStage(e.target.value as Stage)}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Next step"><input value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="Due"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
