import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { uid, useClientLookup, useStore } from '../data/store';
import type { TimeEntry } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, ClientSelect, Field, Modal, Pill } from '../components/ui';
import { Icon } from '../components/Icon';
import { daysFromToday, money, shortDate, todayISO } from '../lib/format';

const TIMER_KEY = 'bo-hq-timer';
type Timer = { start: number; clientId: string; task: string } | null;

export default function Time() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const [params, setParams] = useSearchParams();
  const clients = db.clients.filter((c) => !c.own);
  const [timer, setTimer] = useState<Timer>(() => { try { return JSON.parse(localStorage.getItem(TIMER_KEY) || 'null'); } catch { return null; } });
  const [now, setNow] = useState(Date.now());
  const [tClient, setTClient] = useState(clients[0]?.id ?? '');
  const [tTask, setTTask] = useState('');

  useEffect(() => { if (!timer) return; const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, [timer]);
  useEffect(() => { try { localStorage.setItem(TIMER_KEY, JSON.stringify(timer)); } catch { /* ignore */ } }, [timer]);

  const elapsed = timer ? Math.floor((now - timer.start) / 1000) : 0;
  const clock = `${Math.floor(elapsed / 3600)}:${String(Math.floor(elapsed / 60) % 60).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const stop = () => {
    if (!timer) return;
    const hours = Math.max(0.25, Math.round((elapsed / 3600) * 4) / 4);
    update((db) => { db.time.unshift({ id: uid(), clientId: timer.clientId, task: timer.task || 'Work session', date: todayISO(), hours, billing: 'In quote' }); });
    setTimer(null);
    toast(`Saved ${hours}h`);
  };

  const week = db.time.filter((t) => daysFromToday(t.date) > -7).sort((a, b) => b.date.localeCompare(a.date));
  const available = db.capacity.reduce((a, c) => a + c.available, 0);
  const committed = db.capacity.reduce((a, c) => a + c.committed, 0);

  // Real hourly rate: accepted quote ÷ hours logged on that client.
  const rates = db.proposals.filter((p) => p.status === 'Accepted').map((p) => {
    const quote = p.lines.reduce((a, l) => a + l.amount, 0);
    const hours = db.time.filter((t) => t.clientId === p.clientId && t.billing === 'In quote').reduce((a, t) => a + t.hours, 0);
    return { clientId: p.clientId, quote, hours, rate: hours ? quote / hours : null };
  });

  return (
    <>
      <TopBar title="Time & capacity" sub="How much time you really have after your day job, and where it goes">
        <button type="button" className="btn primary" onClick={() => setParams({ new: '1' })}><Icon name="plus" size={18} stroke={2.2} />Log time</button>
      </TopBar>
      <div className="row-wrap">
        <section className="card dark grow-1" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="label">Timer</div>
          <div className="num" style={{ fontSize: 44 }}>{clock}</div>
          {timer ? <div style={{ color: 'var(--on-forest)' }}>{client(timer.clientId).name}{timer.task ? ` · ${timer.task}` : ''}</div> : (
            <div className="form-grid">
              <ClientSelect clients={clients} value={tClient} onChange={setTClient} />
              <input className="input" value={tTask} onChange={(e) => setTTask(e.target.value)} placeholder="What are you working on?" aria-label="Task" />
            </div>
          )}
          <button type="button" className="btn light" style={{ alignSelf: 'flex-start' }} onClick={() => (timer ? stop() : setTimer({ start: Date.now(), clientId: tClient, task: tTask }))}>
            {timer ? 'Stop & save' : 'Start timer'}
          </button>
        </section>
        <section className="card grow-3">
          <div className="card-head"><h2>This week’s capacity</h2><span className="small"><strong className="strong">{committed} of {available} hours</strong> already committed</span></div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, marginTop: 12 }}>
            {db.capacity.map((c, i) => (
              <div key={c.day} className="stack" style={{ gap: 6, alignItems: 'center' }}>
                <span className="small strong">{c.day}</span>
                {[0, 1, 2, 3].map((n) => (
                  <button key={n} type="button" aria-label={`${c.day} hour ${n + 1}`} title="Tap to change"
                    onClick={() => update((db) => { const d = db.capacity[i]; if (n < d.committed) d.committed = n; else if (n < d.available) d.committed = n + 1; else { d.available = n + 1; } })}
                    style={{ width: '100%', height: 22, borderRadius: 6, border: 'none', cursor: 'pointer', background: n < c.committed ? 'var(--forest)' : n < c.available ? 'var(--mint)' : 'var(--line-soft)' }} />
                ))}
                <span className="tiny muted">{c.committed}h / {c.available}h</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 14 }} className="small">
            <span><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: 'var(--forest)', marginRight: 6 }} />Committed</span>
            <span><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: 'var(--mint)', marginRight: 6 }} />Free</span>
            <span><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: 'var(--line-soft)', marginRight: 6 }} />Not available</span>
          </div>
        </section>
      </div>
      <div className="row-wrap">
        <section className="card grow-3">
          <h2>Time log · last 7 days</h2>
          {week.length === 0 && <p className="empty">No time logged this week.</p>}
          {week.map((t) => (
            <div key={t.id} className="list-row">
              <span className="small muted" style={{ width: 60, fontWeight: 600 }}>{shortDate(t.date)}</span>
              <Badge client={client(t.clientId)} size="sm" />
              <span className="body"><span className="title" style={{ display: 'block' }}>{client(t.clientId).name}</span><span className="small muted">{t.task}</span></span>
              <span className="strong">{t.hours}h</span>
              <Pill kind={t.billing === 'In quote' ? 'mist' : 'neutral'}>{t.billing}</Pill>
            </div>
          ))}
        </section>
        <section className="card grow-2">
          <h2>Your real hourly rate</h2>
          <p className="small muted" style={{ marginTop: 4 }}>Accepted quote ÷ hours logged on it so far</p>
          {rates.map((r) => (
            <div key={r.clientId} className="list-row">
              <Badge client={client(r.clientId)} size="sm" />
              <span className="body"><span className="title" style={{ display: 'block' }}>{client(r.clientId).name}</span><span className="small muted">{money(r.quote)} · {r.hours}h logged</span></span>
              <span className="num" style={{ fontSize: 22, color: r.rate != null && r.rate < db.settings.targetRate ? 'var(--danger)' : undefined }}>{r.rate == null ? '—' : `${money(r.rate)}/h`}</span>
            </div>
          ))}
          <div className="note" style={{ marginTop: 12 }}>Target: <strong>{money(db.settings.targetRate)}/h</strong> or better. Change it in Settings.</div>
        </section>
      </div>
      {params.get('new') === '1' && <LogTime onClose={() => setParams({})} onSave={(t) => { update((db) => { db.time.unshift(t); }); toast('Time logged'); setParams({}); }} />}
    </>
  );
}

function LogTime({ onClose, onSave }: { onClose: () => void; onSave: (t: TimeEntry) => void }) {
  const { db } = useStore();
  const clients = db.clients.filter((c) => !c.own);
  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [task, setTask] = useState('');
  const [date, setDate] = useState(todayISO());
  const [hours, setHours] = useState('1');
  const [billing, setBilling] = useState<TimeEntry['billing']>('In quote');
  return (
    <Modal title="Log time" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={() => onSave({ id: uid(), clientId, task: task || 'Work session', date, hours: Number(hours) || 0, billing })}>Save</button></>}>
      <div className="form-grid">
        <Field label="Client" full><ClientSelect clients={clients} value={clientId} onChange={setClientId} /></Field>
        <Field label="Task" full><input value={task} onChange={(e) => setTask(e.target.value)} /></Field>
        <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Hours"><input type="number" step="0.25" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
        <Field label="Billing"><select value={billing} onChange={(e) => setBilling(e.target.value as TimeEntry['billing'])}><option>In quote</option><option>Billable</option><option>Pre-sale</option></select></Field>
      </div>
    </Modal>
  );
}
