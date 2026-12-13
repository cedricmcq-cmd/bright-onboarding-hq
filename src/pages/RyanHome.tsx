import { Link } from 'react-router-dom';
import { useClientLookup, useStore } from '../data/store';
import { TopBar } from '../components/Shell';
import { Badge, Pill } from '../components/ui';
import { balanceHeadline, openBalance } from '../lib/partner';
import { dueLabel, money, shortDate } from '../lib/format';

export default function RyanHome() {
  const { db } = useStore();
  const client = useClientLookup();
  const mine = db.deals.filter((d) => d.owner === 'ryan');
  const bal = openBalance(db.partnerDeals);
  const shared = new Set(db.clients.filter((c) => c.sharedWithRyan).map((c) => c.id));
  const recent = db.files.filter((f) => shared.has(f.clientId)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <>
      <TopBar title="Hi Ryan" sub="Your Bright Onboarding deals, shared client files and who bills whom" />
      <section className="card dark">
        <div className="label">Billing with Cedric</div>
        <div className="num" style={{ marginTop: 6 }}>{balanceHeadline(bal.net, 'ryan', (n) => money(n, true))}</div>
        <Link to="/billing" className="btn light" style={{ marginTop: 14 }}>See the details</Link>
      </section>
      <div className="row-wrap">
        <section className="card grow-1">
          <div className="card-head"><h2>My deals</h2><Link to="/leads?new=1" className="btn sm">Add a deal</Link></div>
          {mine.map((d) => (
            <Link key={d.id} to={`/leads?d=${d.id}`} className="list-row" style={{ textDecoration: 'none' }}>
              <Badge client={client(d.clientId)} size="sm" />
              <span className="body"><span className="title" style={{ display: 'block' }}>{client(d.clientId).name}</span><span className="small muted">{d.nextStep} · {dueLabel(d.nextDue)}</span></span>
              <Pill kind={d.stage === 'Won' ? 'forest' : 'mist'}>{d.stage}</Pill>
            </Link>
          ))}
        </section>
        <section className="card grow-1">
          <div className="card-head"><h2>New in shared files</h2><Link to="/clients" className="small strong" style={{ color: 'var(--mint-text)' }}>All files</Link></div>
          {recent.map((f) => (
            <Link key={f.id} to={`/clients?c=${f.clientId}`} className="list-row" style={{ textDecoration: 'none' }}>
              <span className={`chip ${f.kind}`}>{f.kind}</span>
              <span className="body"><span className="title" style={{ display: 'block', overflowWrap: 'anywhere' }}>{f.name}</span><span className="small muted">{client(f.clientId).name} · {shortDate(f.date)}</span></span>
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
