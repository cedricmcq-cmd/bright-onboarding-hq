import { useState } from 'react';
import { uid, useStore } from '../data/store';
import type { PriceCategory, PriceItem } from '../data/types';
import { TopBar } from '../components/Shell';
import { Field, Modal, Seg } from '../components/ui';
import { Icon } from '../components/Icon';
import { money } from '../lib/format';

const CATS: PriceCategory[] = ['Website', 'App', 'Add-on', 'Monthly', 'Hourly'];

/** A quote that strayed more than 15% from the book price. */
function drifted(p: PriceItem) {
  if (p.price == null || p.quotedLow == null || p.quotedHigh == null) return false;
  return p.quotedLow < p.price * 0.85 || p.quotedHigh > p.price * 1.15;
}

export default function Prices() {
  const { db, update, toast } = useStore();
  const [cat, setCat] = useState<'All' | PriceCategory>('All');
  const [adding, setAdding] = useState(false);
  const items = db.prices.filter((p) => cat === 'All' || p.category === cat);
  const drift = db.prices.filter(drifted);

  return (
    <>
      <TopBar title="Price book" sub="What you charge for each piece, and what you actually quoted, so every new proposal lines up">
        <button type="button" className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2.2} />Add price</button>
      </TopBar>
      <Seg label="Category" value={cat} onChange={setCat} options={[{ value: 'All', label: 'All' }, ...CATS.map((c) => ({ value: c, label: c }))]} />
      <div className="row-wrap">
        <section className="card grow-3 tight table-scroll">
          <table className="table" style={{ minWidth: 620 }}>
            <thead><tr><th>Item</th><th>Standard</th><th>Quoted range</th><th>Last used</th></tr></thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td><div className="strong">{p.name}</div><div className="small muted">{p.category} · {p.unit}</div></td>
                  <td>
                    <input className="input" style={{ width: 120, fontWeight: 700 }} type="number" inputMode="decimal" aria-label={`Standard price for ${p.name}`}
                      value={p.price ?? ''} placeholder="Your rate"
                      onChange={(e) => update((db) => { const x = db.prices.find((y) => y.id === p.id)!; x.price = e.target.value === '' ? null : Number(e.target.value); })} />
                  </td>
                  <td className="small">{p.quotedLow == null ? '—' : p.quotedLow === p.quotedHigh ? money(p.quotedLow) : `${money(p.quotedLow)} – ${money(p.quotedHigh)}`}</td>
                  <td className="small">{p.lastUsed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="grow-2 stack" style={{ gap: 16 }}>
          <div className="card">
            <h2>Check before you quote</h2>
            <p className="small" style={{ margin: '8px 0 14px' }}>Items where past quotes drifted more than 15% from the book.</p>
            {drift.length === 0 && <p className="empty">Everything lines up.</p>}
            <div className="stack">
              {drift.map((p) => <div key={p.id} className="warn-box"><div className="strong">{p.name}</div><div className="small">Quoted {money(p.quotedLow)} to {money(p.quotedHigh)} · book says {money(p.price)}</div></div>)}
            </div>
          </div>
          <div className="note">Copy any line into a proposal you’re building in Claude, or pick it when you add a proposal here, so the numbers always match.</div>
        </aside>
      </div>
      {adding && <AddPrice onClose={() => setAdding(false)} onSave={(p) => { update((db) => { db.prices.push(p); }); toast('Price added'); setAdding(false); }} />}
    </>
  );
}

function AddPrice({ onClose, onSave }: { onClose: () => void; onSave: (p: PriceItem) => void }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PriceCategory>('Website');
  const [unit, setUnit] = useState('each');
  const [price, setPrice] = useState('');
  return (
    <Modal title="Add a price" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      <button type="button" className="btn primary" disabled={!name} onClick={() => onSave({ id: uid(), name, category, unit, price: price ? Number(price) : null, quotedLow: null, quotedHigh: null, lastUsed: '—' })}>Save</button></>}>
      <div className="form-grid">
        <Field label="Item" full><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Category"><select value={category} onChange={(e) => setCategory(e.target.value as PriceCategory)}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Unit"><input value={unit} onChange={(e) => setUnit(e.target.value)} /></Field>
        <Field label="Standard price ($)"><input type="number" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
