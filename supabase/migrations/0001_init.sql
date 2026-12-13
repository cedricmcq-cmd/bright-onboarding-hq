-- Bright Onboarding HQ · database
-- Every item the app stores (a client, deal, invoice, file…) is one row in
-- `records`, keyed by collection + id, with the item itself in `data`.
-- `client_id` and `owner` are copied out so row-level security can use them.
--
-- Who can see what is decided here, not in the app:
--   owner   (Cedric) — everything
--   partner (Ryan)   — clients shared with him and their files, his own deals,
--                      and the partner billing tables. Nothing else.

create table public.members (
  email text primary key,
  role text not null check (role in ('owner', 'partner')),
  person_key text not null check (person_key in ('cedric', 'ryan'))
);

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where email = lower(auth.jwt() ->> 'email');
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'owner', false);
$$;

create or replace function public.is_partner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'partner', false);
$$;

create table public.records (
  collection text not null,
  id text not null,
  client_id text,
  owner text,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
create index records_client_idx on public.records (client_id);

create or replace function public.client_is_shared(cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (data ->> 'sharedWithRyan')::boolean from public.records where collection = 'clients' and id = cid), false);
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger records_touch before update on public.records for each row execute function public.touch_updated_at();

-- ---------- row-level security ----------
alter table public.members enable row level security;
alter table public.records enable row level security;

create policy members_read_self on public.members for select
  using (email = lower(auth.jwt() ->> 'email') or public.is_owner());
create policy members_owner_write on public.members for all
  using (public.is_owner()) with check (public.is_owner());

create policy owner_all on public.records for all
  using (public.is_owner()) with check (public.is_owner());

create policy partner_read on public.records for select using (
  public.is_partner() and (
       (collection = 'clients' and (data ->> 'sharedWithRyan')::boolean)
    or (collection = 'files' and public.client_is_shared(client_id))
    or (collection = 'deals' and owner = 'ryan' and public.client_is_shared(client_id))
    or collection in ('partnerDeals', 'settlements')
  ));

create policy partner_insert on public.records for insert with check (
  public.is_partner() and (
       (collection = 'clients' and (data ->> 'sharedWithRyan')::boolean)
    or (collection = 'files' and public.client_is_shared(client_id))
    or (collection = 'deals' and owner = 'ryan')
    or (collection = 'partnerDeals' and owner = 'ryan')
    or collection = 'settlements'
  ));

create policy partner_update on public.records for update using (
  public.is_partner() and (
       (collection = 'deals' and owner = 'ryan')
    or collection = 'partnerDeals'          -- marking deals covered by an invoice
    or collection = 'settlements'
  )) with check (
  public.is_partner() and (
       (collection = 'deals' and owner = 'ryan')
    or collection in ('partnerDeals', 'settlements')
  ));

-- ---------- storage: one private bucket, a folder per client ----------
insert into storage.buckets (id, name, public) values ('lockers', 'lockers', false)
on conflict (id) do nothing;

create policy lockers_owner on storage.objects for all
  using (bucket_id = 'lockers' and public.is_owner())
  with check (bucket_id = 'lockers' and public.is_owner());
create policy lockers_partner_read on storage.objects for select
  using (bucket_id = 'lockers' and public.is_partner() and public.client_is_shared((storage.foldername(name))[1]));
create policy lockers_partner_upload on storage.objects for insert
  with check (bucket_id = 'lockers' and public.is_partner() and public.client_is_shared((storage.foldername(name))[1]));

-- Cedric is the owner. Ryan's email is added from Settings › Partner access.
insert into public.members (email, role, person_key) values ('cedric@brightonboarding.ca', 'owner', 'cedric')
on conflict (email) do nothing;

-- ---------- hardening (applied as harden_helper_functions) ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.is_owner() from public, anon;
revoke execute on function public.is_partner() from public, anon;
revoke execute on function public.client_is_shared(text) from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.is_partner() to authenticated;
grant execute on function public.client_is_shared(text) to authenticated;
create or replace function public.client_is_shared(cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.my_role() is null then false else
    coalesce((select (data ->> 'sharedWithRyan')::boolean from public.records where collection = 'clients' and id = cid), false) end;
$$;
