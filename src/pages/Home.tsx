import { Link } from 'react-router-dom';
import { useClientLookup, useStore } from '../data/store';
import { STAGES } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, Pill } from '../components/ui';
import { Icon } from '../components/Icon';
import { bucket, daysFromToday, dueLabel, greeting, longToday, money, todayISO } from '../lib/format';

type Item = { due: string; clientId: string; title: string; sub: string; tag: string; to: string };

export default function Home() {
  const { db } = useStore();
  const client = useClientLookup();
  const thisMonth = todayISO().slice(0, 7);

  const openDeals = db.deals.filter((d) => d.stage === 'Discovery' || d.stage === 'Proposal sent');
  const pipeline = openDeals.reduce((a, d) => a + (d.value ?? 0), 0);
  const outstanding = db.invoices.filter((i) => i.status === 'Sent');
  const overdueInv = outstanding.filter((i) => i.due && daysFromToday(i.due) < 0);
  const openPromises = db.promises.filter((p) => !p.done);
  const duePromises = openPromises.filter((p) => bucket(p.due) !== 'Later');
  const overduePromises = openPromises.filter((p) => bucket(p.due) === 'Overdue');
  const free = db.capacity.reduce((a, c) => a + c.available, 0);
  const committed = db.capacity.reduce((a, c) => a + c.committed, 0);

  const items: Item[] = [
    ...db.deals.filter((d) => d.nextDue && daysFromToday(d.nextDue) <= 7 && d.stage !== 'Won').map((d) => ({ due: d.nextDue!, clientId: d.clientId, title: d.nextStep, sub: `${client(d.clientId).name} · ${d.title}`, tag: 'Lead', to: `/leads?d=${d.id}` })),
    ...openPromises.filter((p) => daysFromToday(p.due) <= 7).map((p) => ({ due: p.due, clientId: p.clientId, title: p.what, sub: `${client(p.clientId).name} · promised in ${p.source}`, tag: 'Support', to: '/support' })),
    ...outstanding.filter((i) => i.due && daysFromToday(i.due) <= 7).map((i) => ({ due: i.due!, clientId: i.clientId, title: `Invoice #${i.number} · ${money(i.amount)}`, sub: `${client(i.clientId).name} · ${i.description}`, tag: 'Billing', to: '/billing' })),
  ].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8);

  const sentProposals = db.proposals.filter((p) => p.status === 'Sent');
  const invoicedMonth = db.invoices.filter((i) => i.issued.startsWith(thisMonth) && i.status !== 'Draft').reduce((a, i) => a + i.amount, 0);
  const paidMonth = db.invoices.filter((i) => i.paidOn?.startsWith(thisMonth)).reduce((a, i) => a + i.amount, 0);
  const expMonth = db.expenses.filter((e) => e.date.startsWith(thisMonth)).reduce((a, e) => a + e.amount, 0);
  const maxStage = Math.max(1, ...STAGES.map((s) => db.deals.filter((d) => d.stage === s).length));

  return (
    <>
      <TopBar title={`${greeting()}, Cedric`} sub={`${longToday()} · here’s what needs you this week`} />
      <div className="grid kpi">
        <Kpi label="Open pipeline" value={money(pipeline)} sub={`${openDeals.length} deals in discovery or proposal`} to="/leads" link="View leads" />
        <Kpi label="Outstanding" value={money(outstanding.reduce((a, i) => a + i.amount, 0))} sub={`${overdueInv.length} overdue · ${outstanding.length - overdueInv.length} sent`} to="/billing" link="View invoices" danger={overdueInv.length > 0} />
        <Kpi label="Promises due" value={String(duePromises.length)} sub={`${overduePromises.length} overdue · ${duePromises.length - overduePromises.length} this week`} to="/support" link="View support" danger={overduePromises.length > 0} />
        <Kpi label="Hours free this week" value={`${free - committed} of ${free}`} sub="After your day job" to="/time" link="View capacity" />
      </div>

      <div className="row-wrap">
        <section className="card grow-3">
          <div className="card-head"><h2>This week</h2><span className="small muted">Leads, promises and invoices in one list</span></div>
          {items.length === 0 && <p className="empty">Nothing due this week.</p>}
          {items.map((it, i) => {
            const late = daysFromToday(it.due) < 0;
            return (
              <Link key={i} to={it.to} className="list-row week" style={{ textDecoration: 'none' }}>
                <span className="small when" style={{ width: 78, flex: 'none', fontWeight: 600, color: late ? 'var(--danger)' : 'var(--graphite)' }}>{late ? 'Overdue' : dueLabel(it.due)}</span>
                <Badge client={client(it.clientId)} size="sm" />
                <span className="body"><span className="mob-only tiny" style={{ fontWeight: 700, color: late ? 'var(--danger)' : 'var(--mint-text)' }}>{late ? 'Overdue' : dueLabel(it.due)} · {it.tag}</span><span className="title" style={{ display: 'block' }}>{it.title}</span><span className="small muted">{it.sub}</span></span>
                <Pill kind={late ? 'red' : it.tag === 'Lead' ? 'mist' : 'neutral'}>{it.tag}</Pill>
              </Link>
            );
          })}
        </section>
        <section className="card grow-2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-head"><h2>Pipeline</h2><Link to="/leads" className="small strong" style={{ color: 'var(--mint-text)' }}>Open board</Link></div>
          {STAGES.map((s) => {
            const ds = db.deals.filter((d) => d.stage === s);
            const v = ds.reduce((a, d) => a + (d.value ?? 0), 0);
            return (
              <div key={s}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}><span className="strong">{s} · {ds.length}</span><span className="muted">{v ? money(v) : '—'}</span></div>
                <div className="bar" style={{ marginTop: 6 }}><div style={{ width: `${(ds.length / maxStage) * 100}%` }} /></div>
              </div>
            );
          })}
        </section>
      </div>

      <div className="row-wrap">
        <section className="card grow-1">
          <h2>Waiting on a reply</h2>
          {sentProposals.length === 0 && <p className="empty">No proposals out.</p>}
          {sentProposals.map((p) => (
            <Link key={p.id} to={`/proposals?p=${p.id}`} className="list-row" style={{ textDecoration: 'none' }}>
              <span className="small strong" style={{ width: 70, flex: 'none' }}>{p.sentOn ? `${-daysFromToday(p.sentOn)} days` : '—'}</span>
              <Badge client={client(p.clientId)} size="sm" />
              <span className="body"><span className="title" style={{ display: 'block' }}>{p.title}</span><span className="small muted">{client(p.clientId).name} · {money(p.lines.reduce((a, l) => a + l.amount, 0))} · {p.timeline}</span></span>
            </Link>
          ))}
        </section>
        <section className="card grow-1">
          <h2>This month</h2>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 14 }}>
            <div><div className="label">Invoiced</div><div className="num" style={{ fontSize: 24 }}>{money(invoicedMonth)}</div></div>
            <div><div className="label">Paid</div><div className="num" style={{ fontSize: 24 }}>{money(paidMonth)}</div></div>
            <div><div className="label">Expenses</div><div className="num" style={{ fontSize: 24 }}>{money(expMonth)}</div></div>
          </div>
        </section>
      </div>
    </>
  );
}

function Kpi({ label, value, sub, to, link, danger }: { label: string; value: string; sub: string; to: string; link: string; danger?: boolean }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div className="label">{label}</div>
      <div className={`num${danger ? ' danger' : ''}`}>{value}</div>
      <div className="small muted">{sub}</div>
      <Link to={to} className="small" style={{ fontWeight: 600, color: 'var(--mint-text)', display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>{link}<Icon name="arrow" size={16} /></Link>
    </div>
  );
}
