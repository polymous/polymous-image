-- ── SubAlert database schema (Supabase / PostgreSQL) ──────────────────
-- Run this once in your Supabase project: SQL Editor → New query → paste → Run.
-- The app talks to these tables from the SERVER only, using the service_role
-- key (never expose it in the browser). You, as project owner, get full
-- control in the Supabase dashboard (Table Editor) at any time.

create extension if not exists "pgcrypto";

-- One row per workspace (in this single-admin v1 there is one workspace:
-- yours). Settings/templates live here; clients/accounts are real rows so
-- the daily cron can query expirations efficiently.
create table if not exists public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'SubAlert workspace',
  owner_email text,
  settings    jsonb not null default '{}'::jsonb,
  templates   jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.clients (
  id              text primary key,
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  name            text not null,
  email           text,
  phone           text,
  country         text,
  service         text,            -- netflix | disney | prime
  plan            text,
  price           numeric not null default 0,
  currency        text,
  start_date      date,
  expiry_date     date,
  notes           text,
  is_demo         boolean not null default false,
  notifications   jsonb not null default '[]'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists clients_workspace_idx on public.clients (workspace_id);
create index if not exists clients_expiry_idx    on public.clients (expiry_date);

create table if not exists public.accounts (
  id           text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  service      text,
  label        text not null,
  holder       text,
  renews_on    date,
  cost         numeric not null default 0,
  currency     text,
  slots        text,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists accounts_workspace_idx on public.accounts (workspace_id);

-- Row Level Security ON. The app uses the service_role key on the server,
-- which bypasses RLS by design; anon/browser keys get no access.
alter table public.workspaces enable row level security;
alter table public.clients    enable row level security;
alter table public.accounts   enable row level security;

drop policy if exists "service role full access" on public.workspaces;
drop policy if exists "service role full access" on public.clients;
drop policy if exists "service role full access" on public.accounts;
create policy "service role full access" on public.workspaces
  for all to service_role using (true) with check (true);
create policy "service role full access" on public.clients
  for all to service_role using (true) with check (true);
create policy "service role full access" on public.accounts
  for all to service_role using (true) with check (true);

-- Optional: pin your workspace id so the app always uses the same row.
-- (The app auto-creates/finds the first workspace if you skip this.)
-- insert into public.workspaces (name, owner_email)
-- values ('My Streaming Shop', 'you@example.com');

-- ── Multi-user (added: superadmin + seller/sub-admin accounts) ──────────
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  pass_hash     text not null,
  role          text not null check (role in ('superadmin','owner')),
  workspace_id  uuid references public.workspaces(id) on delete cascade,
  status        text not null default 'active' check (status in ('active','suspended')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  last_login_at timestamptz
);
create index if not exists users_workspace_idx on public.users (workspace_id);

create table if not exists public.invites (
  id          uuid primary key default gen_random_uuid(),
  code_hash   text unique not null,
  email_hint  text,
  created_by  uuid references public.users(id) on delete set null,
  status      text not null default 'active' check (status in ('active','used','revoked')),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  used_by     uuid references public.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.users   enable row level security;
alter table public.invites enable row level security;
drop policy if exists "service role full access" on public.users;
drop policy if exists "service role full access" on public.invites;
create policy "service role full access" on public.users
  for all to service_role using (true) with check (true);
create policy "service role full access" on public.invites
  for all to service_role using (true) with check (true);
