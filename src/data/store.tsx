import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Client, DB, UserId } from './types';
import { makeSeed } from './seed';

// Local data store. Everything lives in one object saved to localStorage.
// When Supabase is connected, swap `load`/`save` for queries against the
// tables in supabase/migrations — the screens only use `db` and `update`.

const KEY = 'bo-hq-db-v1';

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* storage unavailable or corrupt: fall back to sample data */ }
  return makeSeed();
}

function save(db: DB) {
  try {
    // object URLs for files added this session only live in memory
    const clean = { ...db, files: db.files.map((f) => (f.url?.startsWith('blob:') ? { ...f, url: undefined } : f)) };
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch { /* ignore quota errors */ }
}

interface StoreValue {
  db: DB;
  update: (fn: (draft: DB) => void) => void;
  reset: () => void;
  user: UserId | null;
  signIn: (u: UserId) => void;
  signOut: () => void;
  toast: (msg: string) => void;
}

const StoreCtx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(load);
  const [user, setUser] = useState<UserId | null>(() => {
    try { return (localStorage.getItem('bo-hq-user') as UserId) || null; } catch { return null; }
  });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => { save(db); }, [db]);

  const update = useCallback((fn: (draft: DB) => void) => {
    setDb((prev) => {
      const draft = structuredClone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const toast = useCallback((msg: string) => {
    setMessage(msg);
    window.setTimeout(() => setMessage(null), 2400);
  }, []);

  const value = useMemo<StoreValue>(() => ({
    db,
    update,
    reset: () => setDb(makeSeed()),
    user,
    signIn: (u) => { setUser(u); try { localStorage.setItem('bo-hq-user', u); } catch { /* ignore */ } },
    signOut: () => { setUser(null); try { localStorage.removeItem('bo-hq-user'); } catch { /* ignore */ } },
    toast,
  }), [db, update, user, toast]);

  return (
    <StoreCtx.Provider value={value}>
      {children}
      {message && <div className="toast" role="status">{message}</div>}
    </StoreCtx.Provider>
  );
}

export function useStore() {
  const v = useContext(StoreCtx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

/** Clients the signed-in person may see. Ryan only sees clients shared with him. */
export function useVisibleClients(): Client[] {
  const { db, user } = useStore();
  return user === 'ryan' ? db.clients.filter((c) => c.sharedWithRyan) : db.clients;
}

export function useClientLookup() {
  const { db } = useStore();
  return useMemo(() => {
    const map = new Map(db.clients.map((c) => [c.id, c]));
    return (id: string): Client => map.get(id) ?? { id, name: 'Unknown client', initials: '?', contact: '', source: '', notes: '', sharedWithRyan: false };
  }, [db.clients]);
}

export const uid = () => Math.random().toString(36).slice(2, 10);
