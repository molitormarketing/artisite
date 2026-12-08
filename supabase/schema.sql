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
