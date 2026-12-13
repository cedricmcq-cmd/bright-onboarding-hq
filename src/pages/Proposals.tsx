import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { uid, useClientLookup, useStore } from '../data/store';
import type { Proposal, ProposalStatus } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, ClientSelect, Field, Modal, Pill, Stat } from '../components/ui';
import { Icon } from '../components/Icon';
import { money, shortDate, todayISO } from '../lib/format';

const total = (p: Proposal) => p.lines.reduce((a, l) => a + l.amount, 0);
const statusKind = (s: ProposalStatus) => (s === 'Accepted' ? 'forest' : s === 'Sent' ? 'mist' : s === 'Declined' ? 'red' : 'neutral');

export default function Proposals() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const [params, setParams] = useSearchParams();
  const filterClient = params.get('client');
  const list = db.proposals.filter((p) => !filterClient || p.clientId === filterClient);
  const sel = list.find((p) => p.id === params.get('p')) ?? list[0];
  const [adding, setAdding] = useState(false);

  const sent = db.proposals.filter((p) => p.status === 'Sent');
  const accepted = db.proposals.filter((p) => p.status === 'Accepted');
  const avg = db.proposals.length ? db.proposals.reduce((a, p) => a + total(p), 0) / db.proposals.length : 0;
  const setStatus = (id: string, s: ProposalStatus) => {
    update((db) => {
      const p = db.proposals.find((x) => x.id === id)!;
      p.status = s;
      if (s === 'Sent' && !p.sentOn) p.sentOn = todayISO();
      const deal = db.deals.find((d) => d.clientId === p.clientId && d.stage !== 'Won' && d.stage !== 'Lost');
      if (deal && s === 'Accepted') { deal.stage = 'Won'; deal.log.unshift({ date: todayISO(), text: `Accepted proposal v${p.version}` }); }
      if (deal && s === 'Sent') { deal.stage = 'Proposal sent'; deal.log.unshift({ date: todayISO(), text: `Sent proposal v${p.version}` }); }
    });
    toast(`Marked ${s.toLowerCase()}`);
  };

  return (
    <>
      <TopBar title="Proposals & quotes" sub="Proposals you build in Claude, with what you quoted and the timelines you promised">
        <button type="button" className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2.2} />Add proposal</button>
      </TopBar>
      <div className="grid kpi">
        <Stat label="Out for reply" value={money(sent.reduce((a, p) => a + total(p), 0))} sub={`${sent.length} proposals`} />
        <Stat label="Accepted" value={money(accepted.reduce((a, p) => a + total(p), 0))} sub={accepted.map((p) => client(p.clientId).name).join(', ') || '—'} />
        <Stat label="Drafts" value={db.proposals.filter((p) => p.status === 'Draft').length} sub="Not sent yet" />
        <Stat label="Average quote" value={money(avg)} sub="All proposals" />
      </div>
      {filterClient && <div><Link to="/proposals" className="btn sm ghost">Showing {client(filterClient).name} · show all</Link></div>}

      <div className="row-wrap">
        <section className="card grow-3 tight table-scroll">
          <table className="table" style={{ minWidth: 600 }}>
            <thead><tr><th>Client &amp; project</th><th>Quoted</th><th>Timeline</th><th>Ver.</th><th>Status</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={`clickable${p.id === sel?.id ? ' selected' : ''}`} onClick={() => setParams({ p: p.id, ...(filterClient ? { client: filterClient } : {}) }, { replace: true })}>
                  <td><button type="button" style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center' }} aria-pressed={p.id === sel?.id}>
                    <Badge client={client(p.clientId)} size="sm" /><span><span className="strong" style={{ display: 'block' }}>{client(p.clientId).name}</span><span className="small muted">{p.title}</span></span>
                  </button></td>
                  <td className="strong">{money(total(p))}</td>
                  <td className="small">{p.timeline}</td>
                  <td className="small">v{p.version}</td>
                  <td><Pill kind={statusKind(p.status)}>{p.status}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <p className="empty">No proposals yet.</p>}
        </section>

        {sel && (
          <aside className="card grow-2" aria-label="Proposal details" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div><div className="label">{client(sel.clientId).name}</div><h2 style={{ marginTop: 4 }}>{sel.title}</h2>
              <div className="muted small" style={{ marginTop: 4 }}>{sel.status === 'Draft' ? 'Draft · not sent' : `Sent ${shortDate(sel.sentOn)}`} · version {sel.version}</div></div>
            <div>
              <div className="label">What you quoted</div>
              <table className="table" style={{ marginTop: 6 }}>
                <tbody>{sel.lines.map((l, i) => <tr key={i}><td>{l.label}</td><td className="strong" style={{ textAlign: 'right' }}>{money(l.amount)}</td></tr>)}</tbody>
                <tfoot><tr><td>Total</td><td style={{ textAlign: 'right' }}>{money(total(sel))}</td></tr></tfoot>
              </table>
              <div className="small muted" style={{ marginTop: 6 }}>{sel.monthly}</div>
            </div>
            <div>
              <div className="label">Timeline you promised · {sel.timeline}</div>
              {sel.milestones.map((m, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0' }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--mint)', flex: 'none' }} />
                  <span style={{ flex: 1 }}>{m.label}</span><span className="strong">{shortDate(m.date)}</span>
                </div>
              ))}
            </div>
            <Link to={`/clients?c=${sel.clientId}`} className="select-card" style={{ textDecoration: 'none' }}>
              <Icon name="proposals" size={22} /><span style={{ flex: 1, minWidth: 0 }}><span className="strong" style={{ display: 'block' }}>{sel.fileName || 'No file yet'}</span><span className="tiny muted">Saved in this client’s locker</span></span><Icon name="ext" size={18} />
            </Link>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {sel.status === 'Draft' && <button type="button" className="btn primary" onClick={() => setStatus(sel.id, 'Sent')}>Mark sent</button>}
              {sel.status === 'Sent' && <button type="button" className="btn primary" onClick={() => setStatus(sel.id, 'Accepted')}>Mark accepted</button>}
              {sel.status === 'Sent' && <button type="button" className="btn ghost" onClick={() => setStatus(sel.id, 'Declined')}>Declined</button>}
              <button type="button" className="btn ghost" onClick={() => { update((db) => { const p = db.proposals.find((x) => x.id === sel.id)!; p.version += 1; p.status = 'Draft'; }); toast('New version started'); }}>New version</button>
            </div>
          </aside>
        )}
      </div>
      {adding && <AddProposal onClose={() => setAdding(false)} />}
    </>
  );
}

function AddProposal({ onClose }: { onClose: () => void }) {
  const { db, update, toast } = useStore();
  const clients = db.clients.filter((c) => !c.own);
  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [timeline, setTimeline] = useState('');
  const [monthly, setMonthly] = useState('');
  const [fileName, setFileName] = useState('');
  const [lines, setLines] = useState([{ label: '', amount: '' }]);
  const priceNames = db.prices.filter((p) => p.price != null);
  const save = () => {
    update((db) => {
      db.proposals.unshift({ id: uid(), clientId, title: title || 'New proposal', status: 'Draft', version: 1, sentOn: null,
        lines: lines.filter((l) => l.label).map((l) => ({ label: l.label, amount: Number(l.amount) || 0 })),
        monthly: monthly || 'No monthly plan', timeline: timeline || 'TBD', milestones: [], fileName, link: '' });
      if (fileName) db.files.unshift({ id: uid(), clientId, name: fileName, kind: fileName.split('.').pop()?.toUpperCase() || 'PDF', section: 'doc', source: 'Built in Claude', size: '—', date: todayISO() });
    });
    toast('Proposal saved');
    onClose();
  };
  return (
    <Modal title="Add a proposal" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Client" full><ClientSelect clients={clients} value={clientId} onChange={setClientId} /></Field>
        <Field label="Project" full><input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Timeline"><input value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="5 weeks" /></Field>
        <Field label="Monthly"><input value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="+ $40/mo care plan" /></Field>
        <Field label="Proposal file name (built in Claude)" full><input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="Client-Proposal-v1.pdf" /></Field>
      </div>
      <div className="stack">
        <div className="label">Quote lines · pick from your price book or type your own</div>
        <datalist id="price-names">{priceNames.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        {lines.map((l, i) => (
          <div key={i} style={{ display: 'flex', gap: 8 }}>
            <input className="input" list="price-names" value={l.label} aria-label="Line item" placeholder="Line item"
              onChange={(e) => { const v = e.target.value; const match = priceNames.find((p) => p.name === v); setLines(lines.map((x, j) => j === i ? { label: v, amount: match && !x.amount ? String(match.price) : x.amount } : x)); }} />
            <input className="input" style={{ width: 130 }} type="number" inputMode="decimal" value={l.amount} aria-label="Amount" placeholder="$"
              onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} />
          </div>
        ))}
        <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setLines([...lines, { label: '', amount: '' }])}>Add line</button>
      </div>
    </Modal>
  );
}
