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
