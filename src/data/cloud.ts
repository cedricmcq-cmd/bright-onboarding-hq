import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DB, UserId } from './types';

// Supabase project "Bright Onboarding HQ" (cedric@brightonboarding.ca).
// The publishable key is safe in the browser: row-level security in the
// database decides what each signed-in person can read and write.
// Set VITE_LOCAL_ONLY=1 to run on sample data with no cloud (for demos/dev).
const URL = import.meta.env.VITE_SUPABASE_URL || 'https://ldxwctdknhocudetjovg.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_lYdYEKOtX8ARWi1JUtkXbw_2ooI6gUo';

export const cloudEnabled = import.meta.env.VITE_LOCAL_ONLY !== '1';
export const supabase: SupabaseClient | null = cloudEnabled ? createClient(URL, KEY) : null;

// Collections stored as rows of public.records (collection, id, client_id, owner, data).
export const COLLECTIONS = ['clients', 'deals', 'proposals', 'prices', 'projects', 'promises', 'time', 'capacity', 'invoices', 'expenses', 'partnerDeals', 'settlements', 'files', 'templates', 'signed', 'posts', 'enquiries'] as const;
type Collection = (typeof COLLECTIONS)[number];

type Row = { collection: string; id: string; client_id: string | null; owner: string | null; data: unknown };

const keyOf = (c: Collection, item: Record<string, unknown>) => String(c === 'capacity' ? item.day : item.id);

function toRow(c: Collection, item: Record<string, unknown>): Row {
  const clientId = c === 'clients' ? item.id : item.clientId;
  // object URLs only live in this browser session; never store them
  const data = c === 'files' && typeof item.url === 'string' && item.url.startsWith('blob:') ? { ...item, url: undefined } : item;
  return { collection: c, id: keyOf(c, item), client_id: clientId == null ? null : String(clientId), owner: typeof item.owner === 'string' ? item.owner : null, data };
}

export async function whoAmI(): Promise<UserId | null> {
  if (!supabase) return null;
  // Cedric can read every member row, so look up the signed-in email specifically.
  const { data: auth } = await supabase.auth.getUser();
  const email = auth.user?.email?.toLowerCase();
  if (!email) return null;
  const { data } = await supabase.from('members').select('person_key').eq('email', email).maybeSingle();
  return (data?.person_key as UserId) ?? null;
}

export async function loadAll(empty: DB): Promise<DB> {
  const db: DB = structuredClone(empty);
  const { data, error } = await supabase!.from('records').select('collection,id,data');
  if (error) throw error;
  for (const r of data ?? []) {
    if (r.collection === 'settings') { db.settings = { ...db.settings, ...(r.data as object) }; continue; }
    const list = (db as unknown as Record<string, unknown[]>)[r.collection];
    if (Array.isArray(list)) list.push(r.data);
  }
  const order = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  db.capacity.sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day));
  return db;
}

/** Write only what changed between two versions of the data. */
export async function saveDiff(prev: DB, next: DB): Promise<string | null> {
  if (!supabase) return null;
  const upserts: Row[] = [];
  const deletes: { collection: string; id: string }[] = [];
  for (const c of COLLECTIONS) {
    const a = (prev as unknown as Record<string, Record<string, unknown>[]>)[c] ?? [];
    const b = (next as unknown as Record<string, Record<string, unknown>[]>)[c] ?? [];
    if (a === b) continue;
    const before = new Map(a.map((x) => [keyOf(c, x), JSON.stringify(x)]));
    const after = new Set<string>();
    for (const item of b) {
      const k = keyOf(c, item);
      after.add(k);
      if (before.get(k) !== JSON.stringify(item)) upserts.push(toRow(c, item));
    }
    for (const k of before.keys()) if (!after.has(k)) deletes.push({ collection: c, id: k });
  }
  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) upserts.push({ collection: 'settings', id: 'main', client_id: null, owner: null, data: next.settings });

  if (upserts.length) {
    const { error } = await supabase.from('records').upsert(upserts, { onConflict: 'collection,id' });
    if (error) return error.message;
  }
  for (const d of deletes) {
    const { error } = await supabase.from('records').delete().eq('collection', d.collection).eq('id', d.id);
    if (error) return error.message;
  }
  return null;
}

// ---------- files in the private "lockers" bucket, one folder per client ----------
export async function uploadToLocker(clientId: string, fileId: string, file: File): Promise<string> {
  const path = `${clientId}/${fileId}-${file.name.replace(/[^\w.\- ]+/g, '_')}`;
  const { error } = await supabase!.storage.from('lockers').upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) throw error;
  return path;
}

export async function signedUrl(path: string): Promise<string | null> {
  const { data } = await supabase!.storage.from('lockers').createSignedUrl(path, 60 * 10);
  return data?.signedUrl ?? null;
}

export async function removeFromLocker(path: string) {
  await supabase!.storage.from('lockers').remove([path]);
}

// ---------- partner access ----------
export async function getPartnerEmail(): Promise<string> {
  const { data } = await supabase!.from('members').select('email').eq('role', 'partner').limit(1).maybeSingle();
  return data?.email ?? '';
}
export async function setPartnerEmail(email: string): Promise<string | null> {
  const clean = email.trim().toLowerCase();
  const del = await supabase!.from('members').delete().eq('role', 'partner');
  if (del.error) return del.error.message;
  if (!clean) return null;
  const { error } = await supabase!.from('members').insert({ email: clean, role: 'partner', person_key: 'ryan' });
  return error?.message ?? null;
}
