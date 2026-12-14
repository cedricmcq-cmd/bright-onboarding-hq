// Bright Onboarding HQ · MCP connector
// Lets Claude (or any MCP client) read, add and update records in the app.
// It never deletes. Every call runs as the signed-in person, so the database's
// row-level security applies: Cedric sees everything, Ryan only his share.
//
// Transport: MCP Streamable HTTP, JSON responses (no streaming needed).
// Auth: OAuth 2.1 via Supabase Auth. Unauthenticated calls get a 401 that
// points the client at this function's protected-resource metadata.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const FN_URL = `${SUPABASE_URL}/functions/v1/mcp`;
const METADATA_URL = `${FN_URL}/.well-known/oauth-protected-resource`;
const PROTOCOL = '2025-06-18';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS, ...extra } });

// ---------- helpers ----------
type Ctx = { db: SupabaseClient; person: 'cedric' | 'ryan'; email: string };
type Rec = Record<string, unknown>;

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const newId = () => crypto.randomUUID().slice(0, 13);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const money = (n: unknown) => (typeof n === 'number' ? '$' + n.toLocaleString('en-CA', { maximumFractionDigits: 2 }) : '—');

class UserError extends Error {}

async function list(ctx: Ctx, collection: string): Promise<Rec[]> {
  const { data, error } = await ctx.db.from('records').select('data').eq('collection', collection);
  if (error) throw new UserError(error.message);
  return (data ?? []).map((r) => r.data as Rec);
}

async function getOne(ctx: Ctx, collection: string, id: string): Promise<Rec> {
  const { data, error } = await ctx.db.from('records').select('data').eq('collection', collection).eq('id', id).maybeSingle();
  if (error) throw new UserError(error.message);
  if (!data) throw new UserError(`No ${collection.replace(/s$/, '')} with id "${id}" that you can see.`);
  return data.data as Rec;
}

async function put(ctx: Ctx, collection: string, item: Rec) {
  const clientId = collection === 'clients' ? item.id : item.clientId;
  const row = { collection, id: String(item.id), client_id: clientId == null ? null : String(clientId), owner: typeof item.owner === 'string' ? item.owner : null, data: item };
  const { error } = await ctx.db.from('records').upsert(row, { onConflict: 'collection,id' });
  if (error) throw new UserError(/row-level security/i.test(error.message) ? 'You don’t have access to change that.' : error.message);
}

/** Find a client by id or (part of) its name. */
async function resolveClient(ctx: Ctx, ref: unknown): Promise<Rec> {
  if (typeof ref !== 'string' || !ref.trim()) throw new UserError('Say which client (name or id).');
  const clients = await list(ctx, 'clients');
  const q = ref.trim().toLowerCase();
  const exact = clients.find((c) => String(c.id) === ref || String(c.name).toLowerCase() === q);
  if (exact) return exact;
  const partial = clients.filter((c) => String(c.name).toLowerCase().includes(q));
  if (partial.length === 1) return partial[0];
  if (partial.length > 1) throw new UserError(`"${ref}" matches several clients: ${partial.map((c) => c.name).join(', ')}. Be more specific.`);
  throw new UserError(`No client called "${ref}". Use add_client first${ctx.person === 'ryan' ? ' (it will be shared with Cedric)' : ''}.`);
}

const clientName = (clients: Rec[], id: unknown) => String(clients.find((c) => c.id === id)?.name ?? 'Unknown client');

// ---------- tools ----------
type Tool = { name: string; description: string; inputSchema: Rec; readOnly?: boolean; ownerOnly?: boolean; run: (ctx: Ctx, a: Rec) => Promise<unknown> };

const str = (description: string) => ({ type: 'string', description });
const num = (description: string) => ({ type: 'number', description });
const date = (description: string) => ({ type: 'string', description: description + ' (YYYY-MM-DD)' });
const STAGES = ['Idea', 'Contacted', 'Discovery', 'Proposal sent', 'Won', 'Lost'];

const TOOLS: Tool[] = [
  {
    name: 'get_overview', readOnly: true,
    description: 'Today at a glance: overdue and upcoming support promises, lead follow-ups due, outstanding invoices, and the Billing with Ryan balance.',
    inputSchema: { type: 'object', properties: {} },
    run: async (ctx) => {
      const t = today();
      const [clients, deals, promises, invoices, pdeals] = await Promise.all([list(ctx, 'clients'), list(ctx, 'deals'), list(ctx, 'promises'), ctx.person === 'cedric' ? list(ctx, 'invoices') : Promise.resolve([]), list(ctx, 'partnerDeals')]);
      const week = new Date(t + 'T00:00:00'); week.setDate(week.getDate() + 7); const w = week.toISOString().slice(0, 10);
      const open = promises.filter((p) => !p.done);
      const net = partnerNet(pdeals);
      return {
        today: t,
        overdue_promises: open.filter((p) => String(p.due) < t).map((p) => ({ id: p.id, client: clientName(clients, p.clientId), what: p.what, due: p.due })),
        promises_this_week: open.filter((p) => String(p.due) >= t && String(p.due) <= w).map((p) => ({ id: p.id, client: clientName(clients, p.clientId), what: p.what, due: p.due })),
        follow_ups_due: deals.filter((d) => d.nextDue && String(d.nextDue) <= w && d.stage !== 'Won' && d.stage !== 'Lost').map((d) => ({ id: d.id, client: clientName(clients, d.clientId), next_step: d.nextStep, due: d.nextDue, stage: d.stage })),
        outstanding_invoices: invoices.filter((i) => i.status === 'Sent').map((i) => ({ id: i.id, number: i.number, client: clientName(clients, i.clientId), amount: i.amount, due: i.due, overdue: i.due ? String(i.due) < t : false })),
        billing_with_ryan: describeNet(net, ctx.person),
      };
    },
  },
  {
    name: 'search', readOnly: true,
    description: 'Search clients, leads, support promises, proposals, locker files and tool logins by text.',
    inputSchema: { type: 'object', properties: { query: str('Words to look for') }, required: ['query'] },
    run: async (ctx, a) => {
      const q = String(a.query ?? '').toLowerCase();
      if (q.length < 2) throw new UserError('Search for at least 2 characters.');
      const cols = ['clients', 'deals', 'promises', 'proposals', 'files', 'projects'];
      const all = await Promise.all(cols.map((c) => list(ctx, c).catch(() => [] as Rec[])));
      const clients = all[0];
      const hits: Rec[] = [];
      all.forEach((items, i) => items.forEach((it) => {
        if (JSON.stringify(it).toLowerCase().includes(q)) hits.push({ type: cols[i], id: it.id, title: it.name ?? it.title ?? it.what, client: it.clientId ? clientName(clients, it.clientId) : undefined });
      }));
      return { results: hits.slice(0, 25), total: hits.length };
    },
  },
  {
    name: 'list_clients', readOnly: true,
    description: 'List clients with their contact, source and whether Ryan can see them.',
    inputSchema: { type: 'object', properties: {} },
    run: async (ctx) => (await list(ctx, 'clients')).filter((c) => !c.own).map((c) => ({ id: c.id, name: c.name, contact: c.contact, source: c.source, notes: c.notes, shared_with_ryan: c.sharedWithRyan })),
  },
  {
    name: 'list_leads', readOnly: true,
    description: 'List leads/deals, optionally filtered by stage. Ryan only sees his own.',
    inputSchema: { type: 'object', properties: { stage: { type: 'string', enum: STAGES } } },
    run: async (ctx, a) => {
      const [clients, deals] = await Promise.all([list(ctx, 'clients'), list(ctx, 'deals')]);
      return deals.filter((d) => !a.stage || d.stage === a.stage).map((d) => ({ id: d.id, client: clientName(clients, d.clientId), title: d.title, stage: d.stage, value: d.value, owner: d.owner, next_step: d.nextStep, next_due: d.nextDue }));
    },
  },
  {
    name: 'list_promises', readOnly: true, ownerOnly: true,
    description: 'List support promises (what was promised to which client, and when it is due).',
    inputSchema: { type: 'object', properties: { include_done: { type: 'boolean', description: 'Include completed ones' } } },
    run: async (ctx, a) => {
      const [clients, ps] = await Promise.all([list(ctx, 'clients'), list(ctx, 'promises')]);
      return ps.filter((p) => a.include_done || !p.done).sort((x, y) => String(x.due).localeCompare(String(y.due)))
        .map((p) => ({ id: p.id, client: clientName(clients, p.clientId), what: p.what, due: p.due, type: p.type, fee: p.fee, source: p.source, done: p.done }));
    },
  },
  {
    name: 'list_invoices', readOnly: true, ownerOnly: true,
    description: 'List invoices (amounts before 13% HST), optionally by status.',
    inputSchema: { type: 'object', properties: { status: { type: 'string', enum: ['Draft', 'Sent', 'Paid'] } } },
    run: async (ctx, a) => {
      const [clients, inv] = await Promise.all([list(ctx, 'clients'), list(ctx, 'invoices')]);
      return inv.filter((i) => !a.status || i.status === a.status).sort((x, y) => Number(y.number) - Number(x.number))
        .map((i) => ({ id: i.id, number: i.number, client: clientName(clients, i.clientId), description: i.description, amount: i.amount, hst: Math.round(Number(i.amount) * 13) / 100, issued: i.issued, due: i.due, status: i.status, paid_on: i.paidOn }));
    },
  },
  {
    name: 'list_files', readOnly: true,
    description: 'List the files and links in a client’s locker.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id') }, required: ['client'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const files = (await list(ctx, 'files')).filter((f) => f.clientId === c.id);
      return { client: c.name, files: files.map((f) => ({ name: f.name, kind: f.kind, section: f.section, source: f.source, size: f.size, date: f.date, link: f.section === 'link' ? f.url : undefined })) };
    },
  },
  {
    name: 'get_billing_with_ryan', readOnly: true,
    description: 'Who invoices whom on shared Bright Onboarding deals since the last settle-up, with the open deals behind it.',
    inputSchema: { type: 'object', properties: {} },
    run: async (ctx) => {
      const pd = await list(ctx, 'partnerDeals');
      const open = pd.filter((d) => !d.settlementId);
      return { ...describeNet(partnerNet(pd), ctx.person), open_deals: open.map((d) => ({ id: d.id, closed_by: d.owner, client: d.clientName, detail: d.detail, pitched: d.pitched, collected: d.collected, costs: d.costs, profit: Number(d.collected) - Number(d.costs) })) };
    },
  },

  {
    name: 'get_file_link', readOnly: true,
    description: 'Get a download link (valid 10 minutes) for a file in a client’s locker, or the address of a saved link.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id'), file: str('File name (or part of it)') }, required: ['client', 'file'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const q = String(a.file ?? '').toLowerCase();
      const matches = (await list(ctx, 'files')).filter((f) => f.clientId === c.id && String(f.name).toLowerCase().includes(q));
      if (!matches.length) throw new UserError(`No file matching "${a.file}" in ${c.name}’s locker.`);
      if (matches.length > 1) throw new UserError(`Several files match: ${matches.map((f) => f.name).join(', ')}. Be more specific.`);
      const f = matches[0];
      if (f.section === 'link' || !f.storagePath) return { name: f.name, link: f.url ?? null, note: f.url ? undefined : 'This entry has no file attached.' };
      const { data, error } = await ctx.db.storage.from('lockers').createSignedUrl(String(f.storagePath), 600);
      if (error || !data) throw new UserError('Couldn’t make a download link: ' + (error?.message ?? 'unknown error'));
      return { name: f.name, download_link: data.signedUrl, expires_in_minutes: 10 };
    },
  },

  // ----- add & update (no deletes) -----
  {
    name: 'add_locker_link',
    description: 'Save a link in a client’s locker: a Claude artifact, Google Drive or Docs link, preview site, Figma file, etc.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id'), name: str('What it is, e.g. "Homepage design (Claude)"'), url: str('https:// address') }, required: ['client', 'name', 'url'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const url = String(a.url ?? '');
      if (!/^https:\/\/[^\s]+\.[^\s]+/.test(url)) throw new UserError('The link must start with https://');
      const item = { id: newId(), clientId: c.id, name: String(a.name), kind: 'LINK', section: 'link', source: ctx.person === 'ryan' ? 'From Ryan (via Claude)' : 'Added via Claude', size: '—', date: today(), url };
      await put(ctx, 'files', item);
      return { added: { client: c.name, name: item.name, url } };
    },
  },
  {
    name: 'add_locker_file',
    description: 'Upload a file into a client’s locker (proposal PDF, deck, image, notes, install file…). Pass the file as base64 in content_base64, or plain text in text_content for .md/.txt/.csv/.html files. Max 10 MB.',
    inputSchema: { type: 'object', properties: {
      client: str('Client name or id'),
      file_name: str('File name with extension, e.g. "Water-Elite-Proposal-v2.pdf"'),
      content_base64: str('The file’s bytes, base64-encoded'),
      text_content: str('Plain-text content instead of base64 (for text files)'),
      section: { type: 'string', enum: ['doc', 'image', 'install', 'brand'], description: 'Locker section; worked out from the file type if left out' },
    }, required: ['client', 'file_name'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const name = String(a.file_name ?? '').trim().replace(/[\/\\]/g, '_');
      if (!name || !name.includes('.')) throw new UserError('Give a file name with an extension, like notes.pdf.');
      let bytes: Uint8Array;
      if (typeof a.content_base64 === 'string' && a.content_base64) {
        try { bytes = Uint8Array.from(atob(a.content_base64.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')), (ch) => ch.charCodeAt(0)); }
        catch { throw new UserError('content_base64 isn’t valid base64.'); }
      } else if (typeof a.text_content === 'string') {
        bytes = new TextEncoder().encode(a.text_content);
      } else throw new UserError('Send the file in content_base64 or text_content.');
      if (bytes.length === 0) throw new UserError('The file is empty.');
      if (bytes.length > 10 * 1024 * 1024) throw new UserError('That file is over 10 MB. Upload it in the app instead.');
      const ext = name.split('.').pop()!.toUpperCase();
      const kind = ext.length > 5 ? 'FILE' : ext;
      const section = typeof a.section === 'string' ? a.section
        : ['JPG', 'JPEG', 'PNG', 'GIF', 'WEBP', 'HEIC'].includes(kind) ? 'image'
        : ['PDF', 'PPTX', 'PPT', 'DOCX', 'DOC', 'KEY', 'TXT', 'MD', 'HTML'].includes(kind) ? 'doc'
        : ['SVG', 'AI', 'EPS'].includes(kind) ? 'brand' : 'install';
      const types: Record<string, string> = { PDF: 'application/pdf', PNG: 'image/png', JPG: 'image/jpeg', JPEG: 'image/jpeg', GIF: 'image/gif', WEBP: 'image/webp', SVG: 'image/svg+xml', TXT: 'text/plain', MD: 'text/markdown', CSV: 'text/csv', HTML: 'text/html', JSON: 'application/json', ZIP: 'application/zip',
        DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', PPTX: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
      const id = newId();
      const path = `${c.id}/${id}-${name.replace(/[^\w.\- ]+/g, '_')}`;
      const { error } = await ctx.db.storage.from('lockers').upload(path, bytes, { contentType: types[kind] ?? 'application/octet-stream', upsert: false });
      if (error) throw new UserError(/row-level security|not allowed|unauthorized/i.test(error.message) ? 'You don’t have access to this client’s locker.' : 'Upload failed: ' + error.message);
      const size = bytes.length < 1024 ? `${bytes.length} B` : bytes.length < 1024 ** 2 ? `${Math.round(bytes.length / 1024)} KB` : `${(bytes.length / 1024 ** 2).toFixed(1)} MB`;
      const item = { id, clientId: c.id, name, kind, section, source: ctx.person === 'ryan' ? 'From Ryan (via Claude)' : 'Added via Claude', size, date: today(), storagePath: path };
      await put(ctx, 'files', item);
      return { added: { client: c.name, name, section, size } };
    },
  },
  {
    name: 'add_client',
    description: 'Add a client. Ryan’s new clients are automatically shared with him.',
    inputSchema: { type: 'object', properties: { name: str('Business name'), contact: str('Contact name, phone or email'), source: str('How they found you'), notes: str('Notes'), shared_with_ryan: { type: 'boolean', description: 'Let Ryan see this client (Cedric only)' } }, required: ['name'] },
    run: async (ctx, a) => {
      const name = String(a.name ?? '').trim(); if (!name) throw new UserError('Give the client a name.');
      const existing = (await list(ctx, 'clients')).find((c) => String(c.name).toLowerCase() === name.toLowerCase());
      if (existing) throw new UserError(`${existing.name} already exists (id ${existing.id}).`);
      const item = { id: newId(), name, initials: initials(name), contact: String(a.contact ?? ''), source: String(a.source ?? (ctx.person === 'ryan' ? 'Ryan' : '')), notes: String(a.notes ?? ''), sharedWithRyan: ctx.person === 'ryan' ? true : Boolean(a.shared_with_ryan) };
      await put(ctx, 'clients', item);
      return { added: item };
    },
  },
  {
    name: 'add_lead',
    description: 'Add a lead/deal for a client. It belongs to whoever is signed in.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id'), title: str('What they want, e.g. "Website redesign"'), value: num('Pitched value in dollars'), stage: { type: 'string', enum: STAGES }, next_step: str('Next step'), next_due: date('When the next step is due'), note: str('A first activity note') }, required: ['client', 'title'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      if (a.next_due && !isDate(a.next_due)) throw new UserError('next_due must look like 2026-12-31.');
      const item = { id: newId(), clientId: c.id, title: String(a.title), stage: STAGES.includes(String(a.stage)) ? a.stage : 'Idea', value: typeof a.value === 'number' ? a.value : null, owner: ctx.person, nextStep: String(a.next_step ?? 'Decide next step'), nextDue: a.next_due ?? null, log: [{ date: today(), text: String(a.note ?? 'Added from Claude') }] };
      await put(ctx, 'deals', item);
      return { added: { id: item.id, client: c.name, title: item.title, stage: item.stage } };
    },
  },
  {
    name: 'update_lead',
    description: 'Update a lead: move its stage, change its value or next step, or log an activity note.',
    inputSchema: { type: 'object', properties: { id: str('Lead id (from list_leads or search)'), stage: { type: 'string', enum: STAGES }, value: num('Pitched value'), next_step: str('Next step'), next_due: date('Next step due'), note: str('Activity to log, e.g. "Called, they want a quote"') }, required: ['id'] },
    run: async (ctx, a) => {
      const d = await getOne(ctx, 'deals', String(a.id));
      const log = Array.isArray(d.log) ? [...d.log] : [];
      if (a.stage && a.stage !== d.stage) { if (!STAGES.includes(String(a.stage))) throw new UserError('Unknown stage.'); d.stage = a.stage; log.unshift({ date: today(), text: `Moved to ${a.stage}` }); }
      if (typeof a.value === 'number') d.value = a.value;
      if (a.next_step) d.nextStep = a.next_step;
      if (a.next_due) { if (!isDate(a.next_due)) throw new UserError('next_due must look like 2026-12-31.'); d.nextDue = a.next_due; }
      if (a.note) log.unshift({ date: today(), text: String(a.note) });
      d.log = log;
      await put(ctx, 'deals', d);
      return { updated: { id: d.id, stage: d.stage, value: d.value, next_step: d.nextStep, next_due: d.nextDue } };
    },
  },
  {
    name: 'add_promise', ownerOnly: true,
    description: 'Record something promised to a client (support), with its due date.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id'), what: str('What was promised'), due: date('Due date'), type: { type: 'string', enum: ['Included', 'Billable', 'Pre-sale'] }, fee: num('Fee if billable'), source: str('Where it was promised, e.g. "a call", "proposal v2"') }, required: ['client', 'what', 'due'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      if (!isDate(a.due)) throw new UserError('due must look like 2026-12-31.');
      const type = ['Included', 'Billable', 'Pre-sale'].includes(String(a.type)) ? a.type : 'Included';
      const item = { id: newId(), clientId: c.id, what: String(a.what), source: String(a.source ?? 'conversation'), due: a.due, type, fee: type === 'Billable' && typeof a.fee === 'number' ? a.fee : null, done: false };
      await put(ctx, 'promises', item);
      return { added: { id: item.id, client: c.name, what: item.what, due: item.due, type } };
    },
  },
  {
    name: 'set_promise_done', ownerOnly: true,
    description: 'Mark a support promise done (or not done).',
    inputSchema: { type: 'object', properties: { id: str('Promise id'), done: { type: 'boolean' } }, required: ['id'] },
    run: async (ctx, a) => {
      const p = await getOne(ctx, 'promises', String(a.id));
      p.done = a.done === undefined ? true : Boolean(a.done);
      await put(ctx, 'promises', p);
      return { updated: { id: p.id, what: p.what, done: p.done } };
    },
  },
  {
    name: 'log_time', ownerOnly: true,
    description: 'Log hours worked for a client.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id'), task: str('What you worked on'), hours: num('Hours, e.g. 1.5'), date: date('Day worked, default today'), billing: { type: 'string', enum: ['In quote', 'Billable', 'Pre-sale'] } }, required: ['client', 'hours'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const hours = Number(a.hours); if (!(hours > 0 && hours <= 24)) throw new UserError('hours must be between 0 and 24.');
      if (a.date && !isDate(a.date)) throw new UserError('date must look like 2026-12-31.');
      const item = { id: newId(), clientId: c.id, task: String(a.task ?? 'Work session'), date: a.date ?? today(), hours, billing: ['In quote', 'Billable', 'Pre-sale'].includes(String(a.billing)) ? a.billing : 'In quote' };
      await put(ctx, 'time', item);
      return { added: { id: item.id, client: c.name, hours, date: item.date } };
    },
  },
  {
    name: 'add_expense', ownerOnly: true,
    description: 'Record a business expense.',
    inputSchema: { type: 'object', properties: { vendor: str('Who you paid'), amount: num('Amount before HST'), hst: num('HST paid'), category: str('Software, Hosting, Domains, Email, Equipment, Stock assets, Other'), date: date('Date, default today') }, required: ['vendor', 'amount'] },
    run: async (ctx, a) => {
      const amount = Number(a.amount); if (!(amount > 0)) throw new UserError('amount must be more than 0.');
      if (a.date && !isDate(a.date)) throw new UserError('date must look like 2026-12-31.');
      const item = { id: newId(), date: a.date ?? today(), vendor: String(a.vendor), category: String(a.category ?? 'Other'), amount, hst: Number(a.hst ?? 0) || 0 };
      await put(ctx, 'expenses', item);
      return { added: item };
    },
  },
  {
    name: 'draft_invoice', ownerOnly: true,
    description: 'Create a draft invoice (amount before 13% HST). It is not sent anywhere; Cedric sends it.',
    inputSchema: { type: 'object', properties: { client: str('Client name or id'), description: str('What it is for'), amount: num('Amount before HST'), due: date('Due date') }, required: ['client', 'amount'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const amount = Number(a.amount); if (!(amount > 0)) throw new UserError('amount must be more than 0.');
      if (a.due && !isDate(a.due)) throw new UserError('due must look like 2026-12-31.');
      const existing = await list(ctx, 'invoices');
      const number = Math.max(1000, ...existing.map((i) => Number(i.number) || 0)) + 1;
      const item = { id: newId(), number, clientId: c.id, description: String(a.description ?? 'Services'), amount, issued: today(), due: a.due ?? null, status: 'Draft', paidOn: null };
      await put(ctx, 'invoices', item);
      return { added: { id: item.id, number, client: c.name, amount, hst: Math.round(amount * 13) / 100, total: Math.round(amount * 113) / 100, status: 'Draft' } };
    },
  },
  {
    name: 'update_invoice_status', ownerOnly: true,
    description: 'Mark an invoice as Sent or Paid (records the date). Does not email anyone.',
    inputSchema: { type: 'object', properties: { id: str('Invoice id or number'), status: { type: 'string', enum: ['Sent', 'Paid'] } }, required: ['id', 'status'] },
    run: async (ctx, a) => {
      const all = await list(ctx, 'invoices');
      const inv = all.find((i) => String(i.id) === String(a.id) || String(i.number) === String(a.id));
      if (!inv) throw new UserError(`No invoice "${a.id}".`);
      inv.status = a.status;
      if (a.status === 'Paid') inv.paidOn = today();
      if (a.status === 'Sent' && !inv.issued) inv.issued = today();
      await put(ctx, 'invoices', inv);
      return { updated: { number: inv.number, status: inv.status, paid_on: inv.paidOn } };
    },
  },
  {
    name: 'add_proposal', ownerOnly: true,
    description: 'Save a proposal you built (e.g. in Claude) with its quote lines and timeline, as a Draft.',
    inputSchema: { type: 'object', properties: {
      client: str('Client name or id'), title: str('Project, e.g. "Website redesign"'),
      lines: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, amount: { type: 'number' } }, required: ['label', 'amount'] } },
      timeline: str('e.g. "5 weeks"'), monthly: str('Monthly plan, e.g. "+ $40/mo care plan"'), file_name: str('Proposal file name'), link: str('Link to the proposal'),
    }, required: ['client', 'title', 'lines'] },
    run: async (ctx, a) => {
      const c = await resolveClient(ctx, a.client);
      const lines = (Array.isArray(a.lines) ? a.lines : []).map((l: Rec) => ({ label: String(l.label), amount: Number(l.amount) || 0 }));
      if (!lines.length) throw new UserError('Add at least one quote line.');
      const item = { id: newId(), clientId: c.id, title: String(a.title), status: 'Draft', version: 1, sentOn: null, lines, monthly: String(a.monthly ?? 'No monthly plan'), timeline: String(a.timeline ?? 'TBD'), milestones: [], fileName: String(a.file_name ?? ''), link: String(a.link ?? '') };
      await put(ctx, 'proposals', item);
      return { added: { id: item.id, client: c.name, title: item.title, total: lines.reduce((s, l) => s + l.amount, 0) } };
    },
  },
  {
    name: 'add_price', ownerOnly: true,
    description: 'Add an item to the price book.',
    inputSchema: { type: 'object', properties: { name: str('Item'), category: { type: 'string', enum: ['Website', 'App', 'Add-on', 'Monthly', 'Hourly'] }, unit: str('e.g. "per page", "each"'), price: num('Standard price') }, required: ['name', 'category'] },
    run: async (ctx, a) => {
      const item = { id: newId(), category: a.category, name: String(a.name), unit: String(a.unit ?? 'each'), price: typeof a.price === 'number' ? a.price : null, quotedLow: null, quotedHigh: null, lastUsed: '—' };
      await put(ctx, 'prices', item);
      return { added: item };
    },
  },
  {
    name: 'add_partner_deal',
    description: 'Billing with Ryan: record money collected on a shared Bright Onboarding deal by whoever is signed in (pitched price, amount collected, costs covered).',
    inputSchema: { type: 'object', properties: { client: str('Client name'), detail: str('What was paid for, e.g. "Deposit"'), pitched: num('Pitched price'), collected: num('Amount collected'), costs: num('Bright Onboarding costs covered') }, required: ['client', 'collected'] },
    run: async (ctx, a) => {
      const collected = Number(a.collected); if (!(collected >= 0)) throw new UserError('collected must be a number.');
      const item = { id: newId(), owner: ctx.person, clientName: String(a.client), detail: String(a.detail ?? ''), pitched: Number(a.pitched ?? 0) || 0, collected, costs: Number(a.costs ?? 0) || 0, settlementId: null };
      await put(ctx, 'partnerDeals', item);
      const profit = item.collected - item.costs;
      return { added: { ...item, profit, other_partners_half: profit / 2 }, balance: describeNet(partnerNet(await list(ctx, 'partnerDeals')), ctx.person) };
    },
  },
];

function partnerNet(pd: Rec[]) {
  const open = pd.filter((d) => !d.settlementId);
  const half = (d: Rec) => (Number(d.collected) - Number(d.costs)) / 2;
  const cedricOwesRyan = open.filter((d) => d.owner === 'cedric').reduce((s, d) => s + half(d), 0);
  const ryanOwesCedric = open.filter((d) => d.owner === 'ryan').reduce((s, d) => s + half(d), 0);
  return { cedricOwesRyan, ryanOwesCedric, net: ryanOwesCedric - cedricOwesRyan };
}
function describeNet(n: ReturnType<typeof partnerNet>, me: 'cedric' | 'ryan') {
  const amt = money(Math.abs(Math.round(n.net * 100) / 100));
  const summary = Math.abs(n.net) < 0.005 ? 'All square' : n.net > 0 ? (me === 'cedric' ? `Invoice Ryan ${amt}` : `Cedric invoices you ${amt}`) : (me === 'cedric' ? `Ryan invoices you ${amt}` : `Invoice Cedric ${amt}`);
  return { summary, ryan_owes_cedric: n.ryanOwesCedric, cedric_owes_ryan: n.cedricOwesRyan };
}

// ---------- MCP plumbing ----------
function toolList(person: 'cedric' | 'ryan') {
  return TOOLS.filter((t) => person === 'cedric' || !t.ownerOnly).map((t) => ({
    name: t.name, description: t.description, inputSchema: t.inputSchema,
    annotations: { readOnlyHint: Boolean(t.readOnly), destructiveHint: false, idempotentHint: Boolean(t.readOnly), openWorldHint: false },
  }));
}

async function handleRpc(msg: Rec, ctx: Ctx): Promise<Rec | null> {
  const id = msg.id;
  const reply = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
  const method = String(msg.method ?? '');
  if (id === undefined || id === null) return null; // notification (e.g. notifications/initialized)

  switch (method) {
    case 'initialize': {
      const asked = (msg.params as Rec | undefined)?.protocolVersion;
      return reply({
        protocolVersion: typeof asked === 'string' ? asked : PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'bright-onboarding-hq', title: 'Bright Onboarding HQ', version: '1.0.0' },
        instructions: `Bright Onboarding HQ is ${ctx.person === 'cedric' ? 'Cedric’s' : 'Ryan’s (partner) view of Cedric’s'} business app. Dates are YYYY-MM-DD in Toronto time. Amounts are Canadian dollars before 13% HST. Nothing can be deleted through this connector. Find ids with search or the list_ tools before updating.`,
      });
    }
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: toolList(ctx.person) });
    case 'tools/call': {
      const p = (msg.params ?? {}) as Rec;
      const tool = TOOLS.find((t) => t.name === p.name);
      if (!tool || (tool.ownerOnly && ctx.person !== 'cedric')) return fail(-32602, `Unknown tool: ${p.name}`);
      try {
        const out = await tool.run(ctx, (p.arguments ?? {}) as Rec);
        return reply({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] });
      } catch (e) {
        const message = e instanceof UserError ? e.message : 'Something went wrong: ' + (e as Error).message;
        return reply({ content: [{ type: 'text', text: message }], isError: true });
      }
    }
    default: return fail(-32601, `Method not found: ${method}`);
  }
}

function unauthorized(reason: string) {
  return json({ error: 'unauthorized', error_description: reason }, 401, {
    'WWW-Authenticate': `Bearer resource_metadata="${METADATA_URL}"`,
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  // OAuth protected-resource metadata (RFC 9728): tells clients to sign in with Supabase Auth.
  if (url.pathname.endsWith('/.well-known/oauth-protected-resource')) {
    return json({
      resource: FN_URL,
      authorization_servers: [`${SUPABASE_URL}/auth/v1`],
      bearer_methods_supported: ['header'],
      resource_name: 'Bright Onboarding HQ',
    });
  }

  if (req.method === 'GET') return new Response('Bright Onboarding HQ MCP connector. Use POST.', { status: 405, headers: { ...CORS, Allow: 'POST' } });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: CORS });

  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return unauthorized('Sign in required');

  // Every database call runs as this person, so row-level security applies.
  const db = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userErr } = await db.auth.getUser(token);
  if (userErr || !userData.user?.email) return unauthorized('Token is invalid or expired');
  const email = userData.user.email.toLowerCase();
  const { data: member } = await db.from('members').select('person_key').eq('email', email).maybeSingle();
  if (!member) return json({ error: 'forbidden', error_description: `${email} isn’t on the Bright Onboarding HQ team.` }, 403);
  const ctx: Ctx = { db, person: member.person_key as 'cedric' | 'ryan', email };

  let body: unknown;
  try { body = await req.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }

  const batch = Array.isArray(body) ? body : [body];
  const results = (await Promise.all(batch.map((m) => handleRpc(m as Rec, ctx)))).filter(Boolean);
  if (!results.length) return new Response(null, { status: 202, headers: CORS });
  return json(Array.isArray(body) ? results : results[0]);
});
