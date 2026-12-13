import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { uid, useStore, useVisibleClients } from '../data/store';
import type { LockerFile, LockerSection } from '../data/types';
import { TopBar } from '../components/Shell';
import { Badge, Field, Modal, Pill, Seg, Switch } from '../components/ui';
import { Icon } from '../components/Icon';
import { fileKind, fileSize, sectionFor, shortDate, todayISO } from '../lib/format';
import { removeFromLocker, signedUrl, uploadToLocker } from '../data/cloud';

const SECTIONS: { value: 'all' | LockerSection; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'doc', label: 'Proposals & docs' },
  { value: 'image', label: 'Images' },
  { value: 'install', label: 'Installs & files' },
  { value: 'brand', label: 'Brand kit' },
  { value: 'link', label: 'Links' },
];

export default function Clients() {
  const { db, update, user, toast, cloud } = useStore();
  const isRyan = user === 'ryan';
  const clients = useVisibleClients().filter((c) => !c.own);
  const [params, setParams] = useSearchParams();
  const sel = clients.find((c) => c.id === params.get('c')) ?? clients[0];
  const [tab, setTab] = useState<'all' | LockerSection>('all');
  const [over, setOver] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [newClient, setNewClient] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  if (!sel) return <><TopBar title={isRyan ? 'Shared files' : 'Client lockers'} sub={isRyan ? 'Client lockers Cedric has shared with you' : 'Every file for each client'} /><p className="empty">{isRyan ? 'Nothing has been shared with you yet.' : 'No clients yet.'}</p>{!isRyan && <button type="button" className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => setNewClient(true)}>Add a client</button>}{newClient && <AddClient onClose={() => setNewClient(false)} />}</>;

  const files = db.files.filter((f) => f.clientId === sel.id);
  const shown = files.filter((f) => tab === 'all' || f.section === tab);
  const count = (s: 'all' | LockerSection) => (s === 'all' ? files.length : files.filter((f) => f.section === s).length);

  const addFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    if (cloud) toast(`Uploading ${files.length} file${files.length > 1 ? 's' : ''}…`);
    const added: LockerFile[] = [];
    for (const f of files) {
      const kind = fileKind(f.name);
      const id = uid();
      let storagePath: string | undefined;
      if (cloud) {
        try { storagePath = await uploadToLocker(sel.id, id, f); }
        catch (e) { toast(`Couldn’t upload ${f.name}: ${(e as Error).message}`); continue; }
      }
      added.push({ id, clientId: sel.id, name: f.name, kind, section: tab === 'all' ? sectionFor(kind) : tab, source: isRyan ? 'From Ryan' : 'Made by you', size: fileSize(f.size), date: todayISO(), url: URL.createObjectURL(f), storagePath });
    }
    if (!added.length) return;
    update((db) => { db.files.unshift(...added); });
    toast(`${added.length} file${added.length > 1 ? 's' : ''} added to ${sel.name}`);
  };

  const open = async (f: LockerFile) => {
    if (f.url) { window.open(f.url, '_blank', 'noopener'); return; }
    if (f.storagePath) {
      const w = window.open('', '_blank');
      const link = await signedUrl(f.storagePath);
      if (link && w) w.location.href = link; else { w?.close(); toast('Couldn’t open that file'); }
      return;
    }
    toast('No file attached to this entry');
  };

  return (
    <>
      <TopBar title={isRyan ? 'Shared files' : 'Client lockers'} sub={isRyan ? 'Client lockers Cedric has shared with you' : 'Every proposal, deck, photo, install file and brand asset for each client'}>
        {!isRyan && <button type="button" className="btn" onClick={() => setNewClient(true)}><Icon name="plus" size={18} />Add client</button>}
        <button type="button" className="btn primary" onClick={() => input.current?.click()}><Icon name="upload" size={18} stroke={2} />Upload files</button>
      </TopBar>
      <input ref={input} type="file" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = ''; }} />

      <div className="mob-only">
        <Seg scroll label="Client" value={sel.id} onChange={(id) => setParams({ c: id }, { replace: true })} options={clients.map((c) => ({ value: c.id, label: c.name }))} />
      </div>

      <div className="row-wrap">
        <nav aria-label="Clients" className="desk-only stack" style={{ flex: '1 1 250px', gap: 8 }}>
          {clients.map((c) => (
            <button key={c.id} type="button" className="select-card" aria-pressed={c.id === sel.id} onClick={() => setParams({ c: c.id }, { replace: true })}>
              <Badge client={c} size="sm" />
              <span style={{ flex: 1, minWidth: 0 }}><span className="strong" style={{ display: 'block', fontSize: 15 }}>{c.name}</span><span className="tiny muted">{db.files.filter((f) => f.clientId === c.id).length} files{!isRyan && c.sharedWithRyan ? ' · shared with Ryan' : ''}</span></span>
            </button>
          ))}
        </nav>

        <section className="card grow-3" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
            <Badge client={sel} size="lg" />
            <div style={{ flex: '1 1 200px', minWidth: 0 }}><h2 style={{ fontSize: 24 }}>{sel.name}</h2><div className="small muted">{files.length} files</div></div>
            {isRyan ? <Pill kind="mist">Shared with you</Pill> : (
              <label style={{ display: 'flex', alignItems: 'center', gap: 10 }} className="small strong">
                Ryan can see this
                <Switch on={sel.sharedWithRyan} label={`Share ${sel.name} with Ryan`} onChange={(v) => { update((db) => { db.clients.find((c) => c.id === sel.id)!.sharedWithRyan = v; }); toast(v ? 'Shared with Ryan' : 'Only you can see this now'); }} />
              </label>
            )}
            <button type="button" className="btn ghost" onClick={() => setLinkOpen(true)}><Icon name="link" size={18} />Add link</button>
          </div>

          <Seg role="tab" scroll label="Locker sections" value={tab} onChange={setTab} options={SECTIONS.map((s) => ({ value: s.value, label: `${s.label} · ${count(s.value)}` }))} />

          <div className={`dropzone${over ? ' over' : ''}`} role="button" tabIndex={0}
            onClick={() => input.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles(e.dataTransfer.files); }}>
            <Icon name="upload" size={24} />
            <div className="small"><strong className="strong">Drop files here or tap to choose</strong> · PDFs, decks, photos, installers, zips, anything.</div>
          </div>

          {shown.length === 0 && <p className="empty">Nothing here yet for this client.</p>}

          {tab === 'image' && shown.length > 0 ? (
            <div className="img-grid">
              {shown.map((f) => (
                <button key={f.id} type="button" onClick={() => open(f)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="img-tile">{f.url ? <img src={f.url} alt={f.name} /> : <Icon name="image" size={30} />}</div>
                  <span className="small strong" style={{ overflowWrap: 'anywhere' }}>{f.name}</span>
                  <span className="tiny muted">{f.source} · {f.size}</span>
                </button>
              ))}
            </div>
          ) : (
            <div>
              {shown.map((f) => (
                <div key={f.id} className="list-row">
                  <span className={`chip ${f.kind}`}>{f.kind}</span>
                  <span className="body"><span className="title" style={{ display: 'block', overflowWrap: 'anywhere' }}>{f.name}</span><span className="small muted">{f.source} · {f.size} · {shortDate(f.date)}</span></span>
                  <button type="button" className="icon-btn" aria-label={`Open ${f.name}`} onClick={() => open(f)}><Icon name={f.section === 'link' ? 'ext' : 'download'} size={18} /></button>
                  {!isRyan && (
                    <button type="button" className="icon-btn" aria-label={`Remove ${f.name}`} onClick={() => {
                      if (window.confirm(`Remove ${f.name} from ${sel.name}'s locker?`)) { if (f.storagePath) void removeFromLocker(f.storagePath); update((db) => { db.files = db.files.filter((x) => x.id !== f.id); }); toast('Removed'); }
                    }}><Icon name="trash" size={18} /></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {newClient && <AddClient onClose={() => setNewClient(false)} onSaved={(id) => setParams({ c: id }, { replace: true })} />}
      {linkOpen && <AddLink onClose={() => setLinkOpen(false)} onSave={(name, url) => { update((db) => { db.files.unshift({ id: uid(), clientId: sel.id, name, kind: 'LINK', section: 'link', source: isRyan ? 'From Ryan' : 'Added by you', size: '—', date: todayISO(), url }); }); toast('Link added'); setLinkOpen(false); }} />}
    </>
  );
}

function AddLink({ onClose, onSave }: { onClose: () => void; onSave: (name: string, url: string) => void }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('https://');
  const valid = /^https?:\/\/.+\..+/.test(url);
  return (
    <Modal title="Add a link" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={!name || !valid} onClick={() => onSave(name, url)}>Save</button></>}>
      <div className="form-grid">
        <Field label="Name" full><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Preview site, Claude canvas…" /></Field>
        <Field label="Web address" full><input type="url" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function AddClient({ onClose, onSaved }: { onClose: () => void; onSaved?: (id: string) => void }) {
  const { update, toast } = useStore();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [shared, setShared] = useState(false);
  const save = () => {
    const id = uid();
    const n = name.trim();
    update((db) => { db.clients.push({ id, name: n, initials: n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), contact, source: '', notes: '', sharedWithRyan: shared }); });
    toast('Client added'); onClose(); onSaved?.(id);
  };
  return (
    <Modal title="Add a client" onClose={onClose} actions={<><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button type="button" className="btn primary" disabled={!name.trim()} onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Business name" full><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Contact" full><input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Name · phone or email" /></Field>
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10 }} className="small strong">Ryan can see this client<Switch on={shared} label="Share with Ryan" onChange={setShared} /></label>
    </Modal>
  );
}
