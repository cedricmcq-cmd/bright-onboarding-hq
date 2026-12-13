import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Client, DB, UserId } from './types';
import { makeEmpty, makeSeed } from './seed';
import { cloudEnabled, loadAll, saveDiff, supabase, whoAmI } from './cloud';

// One store for every screen: `db` holds the data, `update` changes it.
// Cloud mode (default): data lives in Supabase, sign-in is by emailed link,
// and the database's row-level security limits what Ryan can see.
// Local mode (VITE_LOCAL_ONLY=1): sample data saved in this browser only.

const LOCAL_KEY = 'bo-hq-db-v1';
export type Status = 'loading' | 'signedOut' | 'notMember' | 'ready' | 'error';

function loadLocal(): DB {
  try { const raw = localStorage.getItem(LOCAL_KEY); if (raw) return JSON.parse(raw) as DB; } catch { /* fall back */ }
  return makeSeed();
}
function saveLocal(db: DB) {
  try {
    const clean = { ...db, files: db.files.map((f) => (f.url?.startsWith('blob:') ? { ...f, url: undefined } : f)) };
    localStorage.setItem(LOCAL_KEY, JSON.stringify(clean));
  } catch { /* ignore */ }
}

interface StoreValue {
  db: DB;
  update: (fn: (draft: DB) => void) => void;
  reset: () => void;
  user: UserId | null;
  email: string | null;
  status: Status;
  cloud: boolean;
  signIn: (u: UserId) => void; // local mode only
  sendLink: (email: string) => Promise<string | null>;
  verifyCode: (email: string, code: string) => Promise<string | null>;
  signOut: () => void;
  reload: () => void;
  toast: (msg: string) => void;
}

const StoreCtx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const cloud = cloudEnabled;
  const [db, setDb] = useState<DB>(() => (cloud ? makeEmpty() : loadLocal()));
  const dbRef = useRef(db);
  const [status, setStatus] = useState<Status>(cloud ? 'loading' : 'ready');
  const [email, setEmail] = useState<string | null>(null);
  const [user, setUser] = useState<UserId | null>(() => {
    if (cloud) return null;
    try { return (localStorage.getItem('bo-hq-user') as UserId) || null; } catch { return null; }
  });
  const [message, setMessage] = useState<string | null>(null);
  const saving = useRef(Promise.resolve());
  const signedIn = useRef(false);

  const toast = useCallback((msg: string) => {
    setMessage(msg);
    window.setTimeout(() => setMessage(null), 2600);
  }, []);

  const commit = useCallback((next: DB) => { dbRef.current = next; setDb(next); }, []);

  const reload = useCallback(async () => {
    if (!cloud || !signedIn.current) return; // nothing to refresh before sign-in
    try {
      await saving.current;
      commit(await loadAll(makeEmpty()));
    } catch (e) { toast('Couldn’t load: ' + (e as Error).message); }
  }, [cloud, commit, toast]);

  // ----- cloud session -----
  useEffect(() => {
    if (!cloud || !supabase) return;
    let alive = true;
    const start = async (sessionEmail: string | null) => {
      if (!alive) return;
      signedIn.current = false;
      if (!sessionEmail) { setEmail(null); setUser(null); setStatus('signedOut'); return; }
      setEmail(sessionEmail);
      setStatus('loading');
      const who = await whoAmI();
      if (!alive) return;
      if (!who) { setUser(null); setStatus('notMember'); return; }
      try {
        const data = await loadAll(makeEmpty());
        if (!alive) return;
        commit(data); setUser(who); setStatus('ready'); signedIn.current = true;
      } catch { setStatus('error'); }
    };
    supabase.auth.getSession().then(({ data }) => start(data.session?.user.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') start(session?.user.email ?? null);
    });
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; sub.subscription.unsubscribe(); document.removeEventListener('visibilitychange', onVisible); };
  }, [cloud, commit, reload]);

  useEffect(() => { if (!cloud) saveLocal(db); }, [cloud, db]);

  const update = useCallback((fn: (draft: DB) => void) => {
    const prev = dbRef.current;
    const next = structuredClone(prev);
    fn(next);
    commit(next);
    if (cloud) {
      saving.current = saving.current.then(async () => {
        const err = await saveDiff(prev, next);
        if (err) { toast('Couldn’t save: ' + err); await reload(); }
      });
    }
  }, [cloud, commit, reload, toast]);

  const value = useMemo<StoreValue>(() => ({
    db, update, user, email, status, cloud, toast, reload: () => { void reload(); },
    reset: () => { if (!cloud) commit(makeSeed()); },
    signIn: (u) => { if (cloud) return; setUser(u); try { localStorage.setItem('bo-hq-user', u); } catch { /* ignore */ } },
    sendLink: async (addr) => {
      if (!supabase) return 'Cloud sign-in is off';
      const { error } = await supabase.auth.signInWithOtp({ email: addr.trim().toLowerCase(), options: { emailRedirectTo: window.location.origin } });
      return error?.message ?? null;
    },
    verifyCode: async (addr, code) => {
      if (!supabase) return 'Cloud sign-in is off';
      const { error } = await supabase.auth.verifyOtp({ email: addr.trim().toLowerCase(), token: code.replace(/\s+/g, ''), type: 'email' });
      return error ? (/expired|invalid/i.test(error.message) ? 'That code didn’t work. Check it, or send a new one.' : error.message) : null;
    },
    signOut: () => {
      if (cloud && supabase) { void supabase.auth.signOut(); commit(makeEmpty()); return; }
      setUser(null); try { localStorage.removeItem('bo-hq-user'); } catch { /* ignore */ }
    },
  }), [db, update, user, email, status, cloud, toast, reload, commit]);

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

export const uid = () => (crypto.randomUUID ? crypto.randomUUID().slice(0, 13) : Math.random().toString(36).slice(2, 10));
