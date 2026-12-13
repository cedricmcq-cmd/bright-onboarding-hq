import { useEffect, useRef, type ReactNode } from 'react';
import type { Client } from '../data/types';
import { Icon } from './Icon';

export function Badge({ client, size }: { client: Pick<Client, 'initials' | 'own'>; size?: 'sm' | 'lg' }) {
  return <span className={['badge', size, client.own ? 'own' : ''].filter(Boolean).join(' ')} aria-hidden="true">{client.initials}</span>;
}

export function Pill({ kind = 'mist', children }: { kind?: 'mist' | 'neutral' | 'red' | 'forest' | 'client'; children: ReactNode }) {
  return <span className={`pill ${kind}`}>{children}</span>;
}

export function Stat({ label, value, sub, danger }: { label: string; value: ReactNode; sub?: ReactNode; danger?: boolean }) {
  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className={`num${danger ? ' danger' : ''}`}>{value}</div>
      {sub && <div className="small muted">{sub}</div>}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange, label, scroll, role = 'pressed' }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; scroll?: boolean; role?: 'pressed' | 'tab';
}) {
  return (
    <div className={`seg${scroll ? ' scroll' : ''}`} role={role === 'tab' ? 'tablist' : 'group'} aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          {...(role === 'tab' ? { role: 'tab', 'aria-selected': o.value === value } : { 'aria-pressed': o.value === value })}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h2 style={{ flex: 1 }}>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        {children}
        <div className="modal-actions">{actions}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return <label className={`field${full ? ' full' : ''}`}><span>{label}</span>{children}</label>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)}><span /></button>;
}

export function Check({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" className="checkbox" aria-pressed={on} aria-label={label} onClick={onChange}>
      <Icon name="check" size={18} stroke={3} />
    </button>
  );
}

export function ClientSelect({ clients, value, onChange }: { clients: Client[]; value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}
