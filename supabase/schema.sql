-- Run once in the Supabase SQL editor.
create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  title text not null default 'Untitled',
  html text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Only the server (service role key) reads and writes. No public policies.
alter table public.sites enable row level security;

-- v0.2: accounts, free drafts, pay to go live
alter table public.sites
  add column user_id uuid references auth.users(id) on delete cascade,
  add column status text not null default 'draft' check (status in ('draft','live','expired')),
  add column tier text check (tier in ('page','app','pro')),
  add column draft_expires_at timestamptz not null default now() + interval '7 days',
  add column live_until timestamptz;
create index if not exists sites_user_id_idx on public.sites(user_id);
create policy "own sites read" on public.sites for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own sites insert draft" on public.sites for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'draft' and tier is null and live_until is null);
create policy "own sites delete" on public.sites for delete to authenticated
  using (user_id = (select auth.uid()));

-- v0.3: data saved by published sites (window.storage shim). Server-only, no public policies.
create table if not exists public.site_data (
  site_id uuid not null references public.sites(id) on delete cascade,
  owner text not null default '',            -- '' = shared by everyone on the site; else a visitor id
  key text not null check (char_length(key) between 1 and 200),
  value text not null check (octet_length(value) <= 1048576),
  updated_at timestamptz not null default now(),
  primary key (site_id, owner, key)
);
alter table public.site_data enable row level security;

-- v0.3: one round trip per storage call. Checks the site's plan, then get/set/delete/list.
create or replace function public.site_data_op(p_slug text, p_owner text, p_op text, p_key text default null, p_value text default null, p_prefix text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  v text;
  n int;
begin
  select id, status, tier, live_until, draft_expires_at into s from sites where slug = p_slug;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if not (
    (s.status = 'live' and (s.live_until is null or s.live_until > now()) and s.tier in ('app','pro'))
    or (s.status = 'draft' and s.draft_expires_at > now())
  ) then return jsonb_build_object('error', 'no_save'); end if;

  if p_op = 'list' then
    return jsonb_build_object('keys', coalesce((
      select jsonb_agg(key order by key) from (
        select key from site_data
        where site_id = s.id and owner = p_owner and left(key, length(p_prefix)) = p_prefix and key not like '\_\_ls:%'
        order by key limit 1000) k), '[]'::jsonb));
  elsif p_op = 'get' then
    select value into v from site_data where site_id = s.id and owner = p_owner and key = p_key;
    return jsonb_build_object('found', found, 'value', v);
  elsif p_op = 'delete' then
    delete from site_data where site_id = s.id and owner = p_owner and key = p_key;
    return jsonb_build_object('ok', true);
  elsif p_op = 'set' then
    if not exists (select 1 from site_data where site_id = s.id and owner = p_owner and key = p_key) then
      select count(*) into n from site_data where site_id = s.id and owner = p_owner;
      if n >= 5000 then return jsonb_build_object('error', 'too_many_keys'); end if;
    end if;
    insert into site_data (site_id, owner, key, value, updated_at) values (s.id, p_owner, p_key, p_value, now())
    on conflict (site_id, owner, key) do update set value = excluded.value, updated_at = now();
    return jsonb_build_object('ok', true);
  end if;
  return jsonb_build_object('error', 'bad_op');
end $$;
revoke all on function public.site_data_op(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.site_data_op(text, text, text, text, text, text) to service_role;
