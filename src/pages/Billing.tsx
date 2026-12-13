import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { uid, useClientLookup, useStore } from '../data/store';
import type { PartnerDeal, UserId } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, ClientSelect, Field, Modal, Pill, Seg, Stat } from '../components/ui';
import { Icon } from '../components/Icon';
import { balanceHeadline, half, openBalance, profit } from '../lib/partner';
import { daysFromToday, money, shortDate, todayISO } from '../lib/format';

const HST = 0.13;
type Tab = 'invoices' | 'expenses' | 'ryan' | 'taxes';

export default function Billing() {
  const { user } = useStore();
  const [params, setParams] = useSearchParams();
  if (user === 'ryan') return <PartnerBilling me="ryan" params={params} setParams={setParams} />;
  const tab = (params.get('tab') as Tab) || 'invoices';
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });
  return (
    <>
      <TopBar title="Billing & finance" sub="Invoices with Ontario HST, expenses, who bills whom with Ryan, and what to hand your accountant" />
      <Seg role="tab" scroll label="Billing sections" value={tab} onChange={setTab} options={[
        { value: 'invoices', label: 'Invoices' }, { value: 'expenses', label: 'Expenses' }, { value: 'ryan', label: 'Billing with Ryan' }, { value: 'taxes', label: 'Taxes & year-end' },
      ]} />
      {tab === 'invoices' && <Invoices />}
      {tab === 'expenses' && <Expenses />}
      {tab === 'ryan' && <PartnerBilling me="cedric" params={params} setParams={setParams} embedded />}
      {tab === 'taxes' && <Taxes />}
    </>
  );
}

function Invoices() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const [adding, setAdding] = useState(false);
  const sent = db.invoices.filter((i) => i.status === 'Sent');
  const overdue = sent.filter((i) => i.due && daysFromToday(i.due) < 0);
  const month = todayISO().slice(0, 7);
  const sorted = [...db.invoices].sort((a, b) => b.number - a.number);
  const set = (id: string, status: 'Sent' | 'Paid') => { update((db) => { const i = db.invoices.find((x) => x.id === id)!; i.status = status; if (status === 'Paid') i.paidOn = todayISO(); if (status === 'Sent') i.issued = todayISO(); }); toast(status === 'Paid' ? 'Marked paid' : 'Marked sent'); };
  return (
    <>
      <div className="grid kpi">
        <Stat label="Outstanding" value={money(sent.reduce((a, i) => a + i.amount, 0))} sub={`${overdue.length} overdue · ${sent.length - overdue.length} sent`} danger={overdue.length > 0} />
        <Stat label="Paid this month" value={money(db.invoices.filter((i) => i.paidOn?.startsWith(month)).reduce((a, i) => a + i.amount, 0))} />
        <Stat label="Drafts" value={db.invoices.filter((i) => i.status === 'Draft').length} sub="Not sent yet" />
        <Stat label="HST on outstanding" value={money(sent.reduce((a, i) => a + i.amount * HST, 0))} sub="13% Ontario HST" />
      </div>
      <section className="card tight table-scroll">
        <div className="card-head" style={{ paddingTop: 10 }}><h2>Invoices</h2><button type="button" className="btn primary sm" onClick={() => setAdding(true)}><Icon name="plus" size={16} />New invoice</button></div>
        <table className="table" style={{ minWidth: 720 }}>
          <thead><tr><th>No.</th><th>Client</th><th>Amount</th><th>HST</th><th>Due</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {sorted.map((i) => {
              const late = i.status === 'Sent' && i.due && daysFromToday(i.due) < 0;
              return (
                <tr key={i.id}>
                  <td className="muted strong">#{i.number}</td>
                  <td><span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Badge client={client(i.clientId)} size="sm" /><span><span className="strong" style={{ display: 'block' }}>{client(i.clientId).name}</span><span className="small muted">{i.description}</span></span></span></td>
                  <td className="strong">{money(i.amount)}</td>
                  <td>{money(i.amount * HST, true)}</td>
                  <td>{shortDate(i.due)}</td>
                  <td><Pill kind={late ? 'red' : i.status === 'Paid' ? 'forest' : i.status === 'Sent' ? 'mist' : 'neutral'}>{late ? 'Overdue' : i.status}</Pill></td>
                  <td>{i.status === 'Draft' ? <button type="button" className="btn sm" onClick={() => set(i.id, 'Sent')}>Mark sent</button> : i.status === 'Sent' ? <button type="button" className="btn sm" onClick={() => set(i.id, 'Paid')}>Mark paid</button> : <span className="tiny muted">Paid {shortDate(i.paidOn)}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      {adding && <NewInvoice onClose={() => setAdding(false)} />}
    </>
  );
}

function NewInvoice({ onClose }: { onClose: () => void }) {
  const { db, update, toast } = useStore();
  const clients = db.clients.filter((c) => !c.own);
  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState('');
  const next = Math.max(1000, ...db.invoices.map((i) => i.number)) + 1;
  return (
    <Modal title={`New invoice #${next}`} onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!amount} onClick={() => { update((db) => { db.invoices.push({ id: uid(), number: next, clientId, description: description || 'Services', amount: Number(amount), issued: todayISO(), due: due || null, status: 'Draft', paidOn: null }); }); toast('Invoice drafted'); onClose(); }}>Save draft</button></>}>
      <div className="form-grid">
        <Field label="Client" full><ClientSelect clients={clients} value={clientId} onChange={setClientId} /></Field>
        <Field label="For" full><input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Deposit, milestone, minor edit…" /></Field>
        <Field label="Amount before HST ($)"><input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Due"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      </div>
      {amount && <p className="small">HST {money(Number(amount) * HST, true)} · total {money(Number(amount) * (1 + HST), true)}</p>}
    </Modal>
  );
}

function Expenses() {
  const { db, update, toast } = useStore();
  const [params, setParams] = useSearchParams();
  const adding = params.get('new') === '1';
  const sorted = [...db.expenses].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="card tight table-scroll">
      <div className="card-head" style={{ paddingTop: 10 }}><h2>Expenses</h2><button type="button" className="btn primary sm" onClick={() => setParams({ tab: 'expenses', new: '1' })}><Icon name="plus" size={16} />Add expense</button></div>
      <table className="table" style={{ minWidth: 560 }}>
        <thead><tr><th>Date</th><th>Vendor</th><th>Category</th><th>Amount</th><th>HST paid</th></tr></thead>
        <tbody>{sorted.map((e) => <tr key={e.id}><td className="muted strong">{shortDate(e.date)}</td><td className="strong">{e.vendor}</td><td>{e.category}</td><td className="strong">{money(e.amount, true)}</td><td>{money(e.hst, true)}</td></tr>)}</tbody>
      </table>
      {adding && <AddExpense onClose={() => setParams({ tab: 'expenses' })} onSave={(e) => { update((db) => { db.expenses.push(e); }); toast('Expense added'); setParams({ tab: 'expenses' }); }} />}
    </section>
  );
}

function AddExpense({ onClose, onSave }: { onClose: () => void; onSave: (e: { id: string; date: string; vendor: string; category: string; amount: number; hst: number }) => void }) {
  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState('Software');
  const [amount, setAmount] = useState('');
  const [hst, setHst] = useState('');
  const [date, setDate] = useState(todayISO());
  return (
    <Modal title="Add an expense" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={!vendor || !amount} onClick={() => onSave({ id: uid(), vendor, category, amount: Number(amount), hst: Number(hst) || 0, date })}>Save</button></>}>
      <div className="form-grid">
        <Field label="Vendor"><input value={vendor} onChange={(e) => setVendor(e.target.value)} /></Field>
        <Field label="Category"><select value={category} onChange={(e) => setCategory(e.target.value)}>{['Software', 'Hosting', 'Domains', 'Email', 'Equipment', 'Stock assets', 'Other'].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Amount ($)"><input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="HST paid ($)"><input type="number" inputMode="decimal" value={hst} onChange={(e) => setHst(e.target.value)} /></Field>
        <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Receipt"><input type="file" accept="image/*,application/pdf" capture="environment" /></Field>
      </div>
    </Modal>
  );
}

function Taxes() {
  const { db } = useStore();
  const year = todayISO().slice(0, 4);
  const revenue = db.invoices.filter((i) => i.status === 'Paid' && i.paidOn?.startsWith(year)).reduce((a, i) => a + i.amount, 0);
  const expenses = db.expenses.filter((e) => e.date.startsWith(year)).reduce((a, e) => a + e.amount, 0);
  const hstCharged = db.invoices.filter((i) => i.status !== 'Draft' && i.issued.startsWith(year)).reduce((a, i) => a + i.amount * HST, 0);
  const hstPaid = db.expenses.filter((e) => e.date.startsWith(year)).reduce((a, e) => a + e.hst, 0);
  const exportCsv = () => {
    const rows = [['Type', 'Date', 'Number', 'Name', 'Description', 'Amount', 'HST', 'Status']];
    db.invoices.forEach((i) => rows.push(['Invoice', i.issued, String(i.number), i.clientId, i.description, i.amount.toFixed(2), (i.amount * HST).toFixed(2), i.status]));
    db.expenses.forEach((e) => rows.push(['Expense', e.date, '', e.vendor, e.category, e.amount.toFixed(2), e.hst.toFixed(2), '']));
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `bright-onboarding-${year}.csv`;
    a.click();
  };
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h2>Year-end package for your accountant · {year}</h2>
      <div className="grid kpi">
        <div><div className="label">Revenue collected</div><div className="num" style={{ fontSize: 26 }}>{money(revenue)}</div></div>
        <div><div className="label">Expenses</div><div className="num" style={{ fontSize: 26 }}>{money(expenses)}</div></div>
        <div><div className="label">HST owing</div><div className="num" style={{ fontSize: 26 }}>{money(hstCharged - hstPaid)}</div><div className="small muted">{money(hstCharged)} charged − {money(hstPaid)} paid</div></div>
        <div><div className="label">Invoices with Ryan</div><div className="num" style={{ fontSize: 26 }}>{db.settlements.length}</div><div className="small muted">Already in sales and expenses</div></div>
      </div>
      <button type="button" className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={exportCsv}><Icon name="download" size={18} />Export CSV</button>
    </section>
  );
}

/** Billing with Ryan (Cedric's view) or Billing with Cedric (Ryan's view). */
function PartnerBilling({ me, params, setParams, embedded }: { me: UserId; params: URLSearchParams; setParams: (p: Record<string, string>) => void; embedded?: boolean }) {
  const { db, update, toast } = useStore();
  const other = me === 'cedric' ? 'Ryan' : 'Cedric';
  const bal = openBalance(db.partnerDeals);
  const [confirm, setConfirm] = useState(false);
  const adding = params.get('new') === '1';
  const closeAdd = () => setParams(embedded ? { tab: 'ryan' } : {});
  const myOwe = me === 'cedric' ? bal.cedricOwesRyan : bal.ryanOwesCedric;
  const theyOwe = me === 'cedric' ? bal.ryanOwesCedric : bal.cedricOwesRyan;
  const fmt = (n: number) => money(n, true);
  const lastSettle = [...db.settlements].sort((a, b) => b.date.localeCompare(a.date))[0];
  const sides: { owner: UserId; title: string; note: string; halfLabel: string; total: string }[] = [
    { owner: me, title: 'Deals you closed', note: `Half the profit is ${other}’s`, halfLabel: `${other}’s half`, total: `Your deals owe ${other}` },
    { owner: me === 'cedric' ? 'ryan' : 'cedric', title: `Deals ${other} closed`, note: `${other} enters these`, halfLabel: 'Your half', total: `${other}’s deals owe you` },
  ];

  const record = (method: string) => {
    const net = bal.net;
    const id = uid();
    update((db) => {
      db.settlements.push({ id, date: todayISO(), from: net > 0 ? 'ryan' : 'cedric', to: net > 0 ? 'cedric' : 'ryan', amount: Math.abs(net), method, dealCount: bal.open.length });
      db.partnerDeals.forEach((d) => { if (!d.settlementId) d.settlementId = id; });
    });
    setConfirm(false);
    toast('Invoice recorded · balance cleared');
  };
  const undo = (id: string) => update((db) => { db.settlements = db.settlements.filter((s) => s.id !== id); db.partnerDeals.forEach((d) => { if (d.settlementId === id) d.settlementId = null; }); });

  return (
    <>
      {!embedded && <TopBar title="Billing with Cedric" sub="Your Bright Onboarding deals, what Cedric closed, and who invoices whom" />}
      <section className="card dark" style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
        <div style={{ flex: '1 1 340px', minWidth: 0 }}>
          <div className="label">Since the last invoice{lastSettle ? ` · ${shortDate(lastSettle.date)}` : ''}</div>
          <div className="num" style={{ fontSize: 38, marginTop: 6 }}>{balanceHeadline(bal.net, me, fmt)}</div>
          <div style={{ color: 'var(--on-forest)', marginTop: 6 }}>{other}’s deals owe you {fmt(theyOwe)} · your deals owe {other} {fmt(myOwe)} · one invoice covers both</div>
        </div>
        {bal.open.length > 0 && <button type="button" className="btn light" onClick={() => setConfirm(true)}><Icon name="check" size={20} stroke={2.4} />Invoice sent &amp; paid</button>}
      </section>

      <div className="row-wrap">
        {sides.map((s) => {
          const rows = bal.open.filter((d) => d.owner === s.owner);
          const sum = rows.reduce((a, d) => a + half(d), 0);
          return (
            <section key={s.owner} className="card table-scroll" style={{ flex: '1 1 100%' }}>
              <div className="card-head"><h2>{s.title}</h2><span className="small muted">{s.note}</span></div>
              <table className="table" style={{ minWidth: 560 }}>
                <thead><tr><th>Deal</th><th>Pitched</th><th>Collected</th><th>Costs</th><th>Profit</th><th>{s.halfLabel}</th></tr></thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id}><td><div className="strong">{d.clientName}</div><div className="tiny muted">{d.detail}</div></td>
                      <td className="muted">{fmt(d.pitched)}</td><td>{fmt(d.collected)}</td><td>{d.costs ? '−' + fmt(d.costs) : '—'}</td><td>{fmt(profit(d))}</td><td className="strong">{fmt(half(d))}</td></tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={6} className="muted">Nothing new since the last invoice.</td></tr>}
                </tbody>
                <tfoot><tr><td colSpan={5}>{s.total}</td><td>{fmt(sum)}</td></tr></tfoot>
              </table>
              {(s.owner === me || me === 'cedric') && (
                <button type="button" className="btn" style={{ marginTop: 14 }} onClick={() => setParams({ ...(embedded ? { tab: 'ryan' } : {}), new: '1', owner: s.owner })}>
                  <Icon name="plus" size={18} />{s.owner === me ? 'Add a deal' : `Add a deal for ${other}`}
                </button>
              )}
            </section>
          );
        })}
      </div>

      <section className="card">
        <h2>Invoices between you and {other}</h2>
        {[...db.settlements].sort((a, b) => b.date.localeCompare(a.date)).map((st, i) => (
          <div key={st.id} className="list-row wrap">
            <span className="small muted strong" style={{ width: 70 }}>{shortDate(st.date)}</span>
            <span className="body"><span className="title" style={{ display: 'block' }}>{st.to === me ? 'You' : other} invoiced {st.from === me ? 'you' : other} {fmt(st.amount)}</span><span className="small muted">{st.method} · covered {st.dealCount} deal{st.dealCount === 1 ? '' : 's'}</span></span>
            {i === 0 && daysFromToday(st.date) === 0 && <button type="button" className="btn sm ghost" onClick={() => undo(st.id)}>Undo</button>}
          </div>
        ))}
        <p className="small muted" style={{ marginTop: 14 }}>Only Bright Onboarding deals you work on together count here. Profit is what was collected minus the costs that person covered. Each of you owes the other half; the two sides cancel out, and whoever is owed sends one invoice for services rendered, whenever it suits you both. This is for knowing who bills whom, not your bookkeeping.</p>
      </section>

      {confirm && (
        <Modal title="Record the invoice" onClose={() => setConfirm(false)} actions={<><button type="button" className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button><button type="button" className="btn primary" onClick={() => record('E-transfer')}>Paid by e-transfer</button><button type="button" className="btn primary" onClick={() => record('Other')}>Paid another way</button></>}>
          <p>{balanceHeadline(bal.net, me, fmt)}. This marks the {bal.open.length} open deals as covered and starts a fresh balance.</p>
        </Modal>
      )}
      {adding && <AddPartnerDeal owner={(params.get('owner') as UserId) || me} prefill={{ client: params.get('client') ?? '', pitched: params.get('pitched') ?? '' }} onClose={closeAdd}
        onSave={(d) => { update((db) => { db.partnerDeals.push(d); }); toast('Deal added'); closeAdd(); }} />}
    </>
  );
}

function AddPartnerDeal({ owner, prefill, onClose, onSave }: { owner: UserId; prefill: { client: string; pitched: string }; onClose: () => void; onSave: (d: PartnerDeal) => void }) {
  const { db } = useStore();
  const [clientName, setClientName] = useState(prefill.client);
  const [detail, setDetail] = useState('');
  const [pitched, setPitched] = useState(prefill.pitched);
  const [collected, setCollected] = useState('');
  const [costs, setCosts] = useState('');
  const p = (Number(collected) || 0) - (Number(costs) || 0);
  return (
    <Modal title={`Add a deal ${owner === 'ryan' ? 'Ryan' : 'Cedric'} closed`} onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!clientName || !collected} onClick={() => onSave({ id: uid(), owner, clientName, detail, pitched: Number(pitched) || 0, collected: Number(collected) || 0, costs: Number(costs) || 0, settlementId: null })}>Save</button></>}>
      <datalist id="client-names">{db.clients.filter((c) => !c.own).map((c) => <option key={c.id} value={c.name} />)}</datalist>
      <div className="form-grid">
        <Field label="Client" full><input list="client-names" value={clientName} onChange={(e) => setClientName(e.target.value)} /></Field>
        <Field label="What was paid for" full><input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Deposit, milestone…" /></Field>
        <Field label="Pitched price ($)"><input type="number" inputMode="decimal" value={pitched} onChange={(e) => setPitched(e.target.value)} /></Field>
        <Field label="Collected ($)"><input type="number" inputMode="decimal" value={collected} onChange={(e) => setCollected(e.target.value)} /></Field>
        <Field label="Costs covered ($)" full><input type="number" inputMode="decimal" value={costs} onChange={(e) => setCosts(e.target.value)} placeholder="Bright Onboarding costs only" /></Field>
      </div>
      <p className="small">Profit {money(p, true)} · half is {money(p / 2, true)}</p>
    </Modal>
  );
}
