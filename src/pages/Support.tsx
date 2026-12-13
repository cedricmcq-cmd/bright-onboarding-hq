import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { uid, useClientLookup, useStore } from '../data/store';
import type { PromiseType } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, Check, ClientSelect, Field, Modal, Pill, Seg, Stat } from '../components/ui';
import { Icon } from '../components/Icon';
import { bucket, dueLabel, money, todayISO } from '../lib/format';

type F = 'Open' | 'Overdue' | 'This week' | 'Later' | 'Done';

export default function Support() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const [params, setParams] = useSearchParams();
  const [f, setF] = useState<F>('Open');
  const rows = db.promises.map((p) => ({ ...p, group: bucket(p.due, p.done) })).sort((a, b) => a.due.localeCompare(b.due));
  const count = (g: F) => rows.filter((r) => r.group === g).length;
  const shown = rows.filter((r) => (f === 'Open' ? r.group !== 'Done' : r.group === f));
  const billable = rows.filter((r) => r.type === 'Billable' && r.fee).reduce((a, r) => a + (r.fee ?? 0), 0);

  return (
    <>
      <TopBar title="Support" sub="Everything you’ve promised clients, where you promised it, and when it’s due">
        <button type="button" className="btn primary" onClick={() => setParams({ new: '1' })}><Icon name="plus" size={18} stroke={2.2} />Add promise</button>
      </TopBar>
      <div className="grid kpi">
        <Stat label="Overdue" value={count('Overdue')} sub="Do these first" danger={count('Overdue') > 0} />
        <Stat label="This week" value={count('This week')} sub="Due in the next 7 days" />
        <Stat label="Later" value={count('Later')} sub="Already scheduled" />
        <Stat label="Billable" value={money(billable)} sub="Add to the next invoice" />
      </div>
      <Seg scroll label="Filter" value={f} onChange={setF} options={(['Open', 'Overdue', 'This week', 'Later', 'Done'] as F[]).map((g) => ({ value: g, label: g === 'Open' ? 'Open' : `${g} · ${count(g)}` }))} />
      <section className="card tight">
        {shown.length === 0 && <p className="empty">Nothing here.</p>}
        {shown.map((r) => (
          <div key={r.id} className="list-row wrap">
            <Check on={r.done} label={r.done ? `Mark "${r.what}" not done` : `Mark "${r.what}" done`} onChange={() => { update((db) => { const p = db.promises.find((x) => x.id === r.id)!; p.done = !p.done; }); if (!r.done) toast('Done'); }} />
            <Badge client={client(r.clientId)} />
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div className={r.done ? 'done-text' : 'strong'}>{r.what}</div>
              <div className="small muted">{client(r.clientId).name} · promised in {r.source}</div>
            </div>
            <Pill kind={r.type === 'Included' ? 'mist' : r.type === 'Billable' ? 'client' : 'neutral'}>{r.type}{r.fee ? ` · ${money(r.fee)}` : ''}</Pill>
            <div style={{ width: 96, textAlign: 'right', flex: 'none' }}>
              <div className="strong" style={{ color: r.group === 'Overdue' ? 'var(--danger)' : undefined }}>{dueLabel(r.due)}</div>
              <div className="tiny muted">{r.group}</div>
            </div>
          </div>
        ))}
      </section>
      {params.get('new') === '1' && <AddPromise onClose={() => setParams({})} />}
    </>
  );
}

function AddPromise({ onClose }: { onClose: () => void }) {
  const { db, update, toast } = useStore();
  const clients = db.clients.filter((c) => !c.own);
  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [what, setWhat] = useState('');
  const [source, setSource] = useState('');
  const [due, setDue] = useState(todayISO());
  const [type, setType] = useState<PromiseType>('Included');
  const [fee, setFee] = useState('');
  return (
    <Modal title="Add a promise" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!what} onClick={() => { update((db) => { db.promises.push({ id: uid(), clientId, what, source: source || 'conversation', due, type, fee: type === 'Billable' && fee ? Number(fee) : null, done: false }); }); toast('Promise added'); onClose(); }}>Save</button></>}>
      <div className="form-grid">
        <Field label="Client" full><ClientSelect clients={clients} value={clientId} onChange={setClientId} /></Field>
        <Field label="What you promised" full><input value={what} onChange={(e) => setWhat(e.target.value)} /></Field>
        <Field label="Where you promised it"><input value={source} onChange={(e) => setSource(e.target.value)} placeholder="a call, proposal v2…" /></Field>
        <Field label="Due"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        <Field label="Type"><select value={type} onChange={(e) => setType(e.target.value as PromiseType)}><option>Included</option><option>Billable</option><option>Pre-sale</option></select></Field>
        {type === 'Billable' && <Field label="Fee ($)"><input type="number" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>}
      </div>
    </Modal>
  );
}
