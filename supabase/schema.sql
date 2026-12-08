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

-- v0.4: AI credits. Site owners' credits pay for "ask Claude" calls made by their sites.
create table if not exists public.credit_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.credit_ledger (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  site_id uuid references public.sites(id) on delete set null,
  visitor text,
  delta integer not null,
  reason text not null,
  model text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user_idx on public.credit_ledger(user_id, created_at desc);
create index if not exists credit_ledger_site_idx on public.credit_ledger(site_id, visitor, created_at desc);
alter table public.credit_accounts enable row level security;
alter table public.credit_ledger enable row level security;
create policy "own credits read" on public.credit_accounts for select to authenticated using (user_id = (select auth.uid()));
create policy "own ledger read" on public.credit_ledger for select to authenticated using (user_id = (select auth.uid()));

-- Adds credits (plan grants, purchases, refunds). Creates the account if needed.
create or replace function public.credit_grant(p_user uuid, p_amount integer, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare b integer;
begin
  insert into credit_accounts (user_id, balance) values (p_user, p_amount)
  on conflict (user_id) do update set balance = credit_accounts.balance + p_amount, updated_at = now()
  returning balance into b;
  insert into credit_ledger (user_id, delta, reason) values (p_user, p_amount, p_reason);
  return b;
end $$;

-- Before an AI call: is the site allowed, does its owner have credits, is the visitor within limits?
create or replace function public.ai_begin(p_slug text, p_visitor text, p_trial integer, p_per_hour integer, p_per_day integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s record; b integer; n integer;
begin
  select id, user_id, status, tier, live_until, draft_expires_at into s from sites where slug = p_slug;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if s.user_id is null or not (
    (s.status = 'live' and (s.live_until is null or s.live_until > now()) and s.tier in ('app','pro'))
    or (s.status = 'draft' and s.draft_expires_at > now())
  ) then return jsonb_build_object('error', 'no_ai'); end if;

  select balance into b from credit_accounts where user_id = s.user_id;
  if not found then
    b := credit_grant(s.user_id, p_trial, 'Welcome credits');
  end if;
  if b < 1 then return jsonb_build_object('error', 'no_credits'); end if;

  select count(*) into n from credit_ledger
    where site_id = s.id and visitor = p_visitor and delta < 0 and created_at > now() - interval '1 hour';
  if n >= p_per_hour then return jsonb_build_object('error', 'rate_visitor'); end if;
  select count(*) into n from credit_ledger
    where site_id = s.id and delta < 0 and created_at > now() - interval '1 day';
  if n >= p_per_day then return jsonb_build_object('error', 'rate_site'); end if;

  return jsonb_build_object('site_id', s.id, 'user_id', s.user_id, 'balance', b);
end $$;

-- After an AI call: charge what it actually cost.
create or replace function public.ai_charge(p_user uuid, p_site uuid, p_visitor text, p_credits integer, p_model text, p_in integer, p_out integer)
returns integer language plpgsql security definer set search_path = public as $$
declare b integer;
begin
  update credit_accounts set balance = balance - p_credits, updated_at = now() where user_id = p_user returning balance into b;
  insert into credit_ledger (user_id, site_id, visitor, delta, reason, model, input_tokens, output_tokens)
    values (p_user, p_site, p_visitor, -p_credits, 'AI call', p_model, p_in, p_out);
  return b;
end $$;

revoke all on function public.credit_grant(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.ai_begin(text, text, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.ai_charge(uuid, uuid, text, integer, text, integer, integer) from public, anon, authenticated;
grant execute on function public.credit_grant(uuid, integer, text) to service_role;
grant execute on function public.ai_begin(text, text, integer, integer, integer) to service_role;
grant execute on function public.ai_charge(uuid, uuid, text, integer, text, integer, integer) to service_role;
