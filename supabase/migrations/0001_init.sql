-- Bright Onboarding HQ · initial schema
-- Run in a Supabase project created under cedric@brightonboarding.ca.
-- Two roles: 'owner' (Cedric, everything) and 'partner' (Ryan: his deals,
-- shared client lockers, and the partner billing tables).

create extension if not exists pgcrypto;

-- ---------- people ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role text not null check (role in ('owner', 'partner'))
);

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'owner');
$$;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

-- ---------- clients & sales ----------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  initials text not null,
  contact text default '',
  source text default '',
  notes text default '',
  shared_with_partner boolean not null default false,
  is_own boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.client_is_shared(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select shared_with_partner from public.clients where id = cid), false);
$$;

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  owner_user uuid not null references public.profiles (id),
  title text not null,
  stage text not null check (stage in ('Idea','Contacted','Discovery','Proposal sent','Won','Lost')),
  value numeric(12,2),
  next_step text default '',
  next_due date,
  created_at timestamptz not null default now()
);

create table public.deal_activity (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  happened_on date not null default current_date,
  body text not null
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null,
  status text not null check (status in ('Draft','Sent','Accepted','Declined')),
  version int not null default 1,
  sent_on date,
  monthly text default '',
  timeline text default '',
  file_name text default '',
  link text default ''
);
create table public.proposal_lines (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals (id) on delete cascade,
  position int not null default 0,
  label text not null,
  amount numeric(12,2) not null
);
create table public.proposal_milestones (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals (id) on delete cascade,
  position int not null default 0,
  label text not null,
  due text not null
);

create table public.prices (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  name text not null,
  unit text not null,
  price numeric(12,2),
  quoted_low numeric(12,2),
  quoted_high numeric(12,2),
  last_used text default ''
);

-- ---------- delivery ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  name text not null,
  status text not null,
  step int not null default 1,
  note text default ''
);
-- Never store passwords here: sign_in is the account/email to use only.
create table public.project_tools (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  purpose text default '',
  sign_in text default '',
  owner text not null check (owner in ('Bright Onboarding','Client','Shared')),
  url text default ''
);

create table public.support_promises (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  what text not null,
  source text default '',
  due date not null,
  type text not null check (type in ('Included','Billable','Pre-sale')),
  fee numeric(12,2),
  done boolean not null default false
);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  task text not null,
  worked_on date not null,
  hours numeric(6,2) not null,
  billing text not null
);

create table public.capacity (
  day text primary key,
  available int not null default 0,
  committed int not null default 0
);

-- ---------- money ----------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number int not null unique,
  client_id uuid not null references public.clients (id),
  description text not null,
  amount numeric(12,2) not null, -- before HST
  issued date not null default current_date,
  due date,
  status text not null check (status in ('Draft','Sent','Paid')),
  paid_on date
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null,
  vendor text not null,
  category text not null,
  amount numeric(12,2) not null,
  hst numeric(12,2) not null default 0,
  receipt_path text
);

-- Billing with Ryan: who invoices whom on shared Bright Onboarding deals.
create table public.partner_settlements (
  id uuid primary key default gen_random_uuid(),
  settled_on date not null default current_date,
  payer uuid not null references public.profiles (id),
  payee uuid not null references public.profiles (id),
  amount numeric(12,2) not null,
  method text default '',
  deal_count int not null default 0
);
create table public.partner_deals (
  id uuid primary key default gen_random_uuid(),
  owner_user uuid not null references public.profiles (id),
  client_name text not null,
  detail text default '',
  pitched numeric(12,2) not null default 0,
  collected numeric(12,2) not null default 0,
  costs numeric(12,2) not null default 0,
  settlement_id uuid references public.partner_settlements (id) on delete set null
);

-- ---------- files ----------
create table public.locker_files (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  name text not null,
  kind text not null,
  section text not null check (section in ('doc','image','install','brand','link')),
  source text default '',
  size_label text default '',
  added_on date not null default current_date,
  storage_path text, -- object in the 'lockers' bucket: <client_id>/<file>
  url text           -- for links
);

create table public.templates (id uuid primary key default gen_random_uuid(), name text not null, description text default '', updated_on date not null default current_date, storage_path text);
create table public.signed_docs (id uuid primary key default gen_random_uuid(), client_id uuid references public.clients (id) on delete cascade, name text not null, signed_on date not null, storage_path text);
create table public.posts (id uuid primary key default gen_random_uuid(), post_on date not null, title text not null, channel text default '', status text not null);
create table public.enquiries (id uuid primary key default gen_random_uuid(), received_on date not null default current_date, who text not null, message text default '', converted boolean not null default false);
create table public.business_settings (id int primary key default 1 check (id = 1), data jsonb not null default '{}'::jsonb);

-- ---------- row-level security ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','clients','deals','deal_activity','proposals','proposal_lines','proposal_milestones','prices','projects','project_tools','support_promises','time_entries','capacity','invoices','expenses','partner_settlements','partner_deals','locker_files','templates','signed_docs','posts','enquiries','business_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

-- Ryan (partner) gets narrow access on top of that:
create policy partner_read_self on public.profiles for select using (public.is_member());

create policy partner_shared_clients on public.clients for select using (shared_with_partner and public.is_member());

create policy partner_own_deals on public.deals for all
  using (owner_user = auth.uid() and public.client_is_shared(client_id))
  with check (owner_user = auth.uid() and public.client_is_shared(client_id));
create policy partner_own_deal_activity on public.deal_activity for all
  using (exists (select 1 from public.deals d where d.id = deal_id and d.owner_user = auth.uid()))
  with check (exists (select 1 from public.deals d where d.id = deal_id and d.owner_user = auth.uid()));

create policy partner_shared_files_read on public.locker_files for select using (public.client_is_shared(client_id) and public.is_member());
create policy partner_shared_files_add on public.locker_files for insert with check (public.client_is_shared(client_id) and public.is_member());

create policy partner_billing_read on public.partner_deals for select using (public.is_member());
create policy partner_billing_write on public.partner_deals for insert with check (owner_user = auth.uid());
create policy partner_billing_edit on public.partner_deals for update using (owner_user = auth.uid() or public.is_member()) with check (public.is_member());
create policy partner_settlements_read on public.partner_settlements for select using (public.is_member());
create policy partner_settlements_add on public.partner_settlements for insert with check (public.is_member());

-- ---------- storage: one private bucket, a folder per client ----------
insert into storage.buckets (id, name, public) values ('lockers', 'lockers', false) on conflict do nothing;

create policy lockers_owner on storage.objects for all
  using (bucket_id = 'lockers' and public.is_owner())
  with check (bucket_id = 'lockers' and public.is_owner());
create policy lockers_partner_read on storage.objects for select
  using (bucket_id = 'lockers' and public.client_is_shared(((storage.foldername(name))[1])::uuid));
create policy lockers_partner_upload on storage.objects for insert
  with check (bucket_id = 'lockers' and public.client_is_shared(((storage.foldername(name))[1])::uuid));
