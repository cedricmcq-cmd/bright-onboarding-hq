import { useState } from 'react';
import { uid, useClientLookup, useStore } from '../data/store';
import type { Post } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, Field, Modal, Pill } from '../components/ui';
import { Icon } from '../components/Icon';
import { shortDate, todayISO } from '../lib/format';

const NEXT: Record<Post['status'], Post['status']> = { Idea: 'Drafted', Drafted: 'Scheduled', Scheduled: 'Posted', Posted: 'Posted' };

export default function Marketing() {
  const { db, update, toast } = useStore();
  const client = useClientLookup();
  const [adding, setAdding] = useState(false);

  const convert = (id: string) => {
    const q = db.enquiries.find((e) => e.id === id)!;
    update((db) => {
      const cid = uid();
      const name = q.who.replace(/^\[Name\]\s*·\s*/, '') || q.who;
      db.clients.push({ id: cid, name, initials: name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), contact: q.who, source: 'Website enquiry', notes: q.message, sharedWithRyan: false });
      db.deals.push({ id: uid(), clientId: cid, title: 'New enquiry', stage: 'Contacted', value: null, owner: 'cedric', nextStep: 'Reply to enquiry', nextDue: todayISO(), log: [{ date: todayISO(), text: q.message }] });
      db.enquiries.find((e) => e.id === id)!.converted = true;
    });
    toast('Added to leads');
  };

  return (
    <>
      <TopBar title="Marketing" sub="A few posts, your best work, and new enquiries. Nothing more.">
        <button type="button" className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2.2} />Add post</button>
      </TopBar>
      <div className="row-wrap">
        <section className="card grow-1">
          <h2>New enquiries</h2>
          {db.enquiries.filter((e) => !e.converted).length === 0 && <p className="empty">No new enquiries.</p>}
          {db.enquiries.filter((e) => !e.converted).map((e) => (
            <div key={e.id} className="list-row wrap">
              <div style={{ flex: '1 1 240px', minWidth: 0 }}><div className="strong">{e.who}</div><div className="small">{e.message}</div><div className="tiny muted">{shortDate(e.date)} · from brightonboarding.ca</div></div>
              <button type="button" className="btn" onClick={() => convert(e.id)}>Make it a lead<Icon name="arrow" size={18} /></button>
            </div>
          ))}
        </section>
        <section className="card grow-1">
          <h2>Posts planned</h2>
          {[...db.posts].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
            <div key={p.id} className="list-row">
              <span className="small muted strong" style={{ width: 60 }}>{shortDate(p.date)}</span>
              <span className="body"><span className="title" style={{ display: 'block' }}>{p.title}</span><span className="small muted">{p.where}</span></span>
              <button type="button" style={{ all: 'unset', cursor: p.status === 'Posted' ? 'default' : 'pointer' }} aria-label={`Status ${p.status}. Move to ${NEXT[p.status]}`}
                onClick={() => update((db) => { const x = db.posts.find((y) => y.id === p.id)!; x.status = NEXT[x.status]; })}>
                <Pill kind={p.status === 'Scheduled' || p.status === 'Posted' ? 'forest' : p.status === 'Drafted' ? 'mist' : 'neutral'}>{p.status}</Pill>
              </button>
            </div>
          ))}
        </section>
      </div>
      <section className="card">
        <div className="card-head"><h2>Our work</h2><span className="small muted">Clients with signed work you can show</span></div>
        {db.signed.map((s) => (
          <div key={s.id} className="list-row"><Badge client={client(s.clientId)} /><span className="body"><span className="title" style={{ display: 'block' }}>{client(s.clientId).name}</span><span className="small muted">{s.name}</span></span><Pill kind="neutral">Ask permission at launch</Pill></div>
        ))}
      </section>
      {adding && <AddPost onClose={() => setAdding(false)} onSave={(p) => { update((db) => { db.posts.push(p); }); toast('Post added'); setAdding(false); }} />}
    </>
  );
}

function AddPost({ onClose, onSave }: { onClose: () => void; onSave: (p: Post) => void }) {
  const [title, setTitle] = useState('');
  const [where, setWhere] = useState('LinkedIn');
  const [date, setDate] = useState(todayISO());
  return (
    <Modal title="Plan a post" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={!title} onClick={() => onSave({ id: uid(), title, where, date, status: 'Idea' })}>Save</button></>}>
      <div className="form-grid">
        <Field label="Post" full><input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Where"><input value={where} onChange={(e) => setWhere(e.target.value)} /></Field>
        <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
