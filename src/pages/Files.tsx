import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { uid, useClientLookup, useStore } from '../data/store';
import { TopBar } from '../components/Shell';
import { Badge, Pill } from '../components/ui';
import { Icon } from '../components/Icon';
import { shortDate, todayISO } from '../lib/format';

export default function Files() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const input = useRef<HTMLInputElement>(null);
  const kits = db.clients.filter((c) => !c.own).map((c) => ({ c, files: db.files.filter((f) => f.clientId === c.id && f.section === 'brand') }));

  return (
    <>
      <TopBar title="Files & templates" sub="Contracts, sales agreements and every client’s brand kit, in one place">
        <button type="button" className="btn primary" onClick={() => input.current?.click()}><Icon name="upload" size={18} />Add template</button>
      </TopBar>
      <input ref={input} type="file" hidden onChange={(e) => {
        const f = e.target.files?.[0]; if (!f) return;
        update((db) => { db.templates.unshift({ id: uid(), name: f.name.replace(/\.[^.]+$/, ''), description: 'Uploaded template', updated: todayISO() }); });
        toast('Template added'); e.target.value = '';
      }} />
      <div className="row-wrap">
        <section className="card grow-3">
          <h2>Contracts &amp; agreements</h2>
          {db.templates.map((t) => (
            <div key={t.id} className="list-row wrap">
              <span style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--mist)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon name="proposals" size={22} /></span>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}><div className="strong">{t.name}</div><div className="small muted">{t.description} · updated {shortDate(t.updated)}</div></div>
              <button type="button" className="btn ghost sm" onClick={() => toast('Opens once storage is connected')}>Use template</button>
            </div>
          ))}
        </section>
        <section className="card grow-2">
          <h2>Signed documents</h2>
          {db.signed.map((s) => (
            <Link key={s.id} to={`/clients?c=${s.clientId}`} className="list-row" style={{ textDecoration: 'none' }}>
              <Badge client={client(s.clientId)} size="sm" />
              <span className="body"><span className="title" style={{ display: 'block' }}>{s.name}</span><span className="small muted">{client(s.clientId).name} · signed {shortDate(s.date)}</span></span>
              <Icon name="arrow" size={18} />
            </Link>
          ))}
        </section>
      </div>
      <h2>Brand kits</h2>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><span className="badge own">BO</span><div><div className="strong">Bright Onboarding</div><div className="small muted">Your brand · Sora + Inter</div></div></div>
          <div style={{ display: 'flex', gap: 6 }}>{['#0C2E27', '#5EEAC4', '#FF7A50', '#F6F5F0'].map((c) => <span key={c} title={c} style={{ flex: 1, height: 40, borderRadius: 10, background: c, border: '1px solid var(--line)' }} />)}</div>
        </div>
        {kits.map(({ c, files }) => (
          <Link key={c.id} to={`/clients?c=${c.id}`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, textDecoration: 'none' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Badge client={c} /><div><div className="strong">{c.name}</div><div className="small muted">{files.length ? `${files.length} brand file${files.length > 1 ? 's' : ''}` : 'Nothing collected yet'}</div></div></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{files.length ? files.map((f) => <Pill key={f.id} kind="neutral">{f.kind}</Pill>) : <Pill kind="neutral">Add in locker</Pill>}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
