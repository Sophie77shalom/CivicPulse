-- CivicPulse optional durable storage.
-- Run this in the Supabase SQL editor, then set SUPABASE_URL and
-- SUPABASE_SERVICE_ROLE_KEY on the host. The app talks to PostgREST directly.

create table if not exists public.reports (
  id text primary key,
  status text not null check (status in ('open', 'in_progress', 'resolved', 'merged')),
  zone_id text not null,
  category_id text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  workspace text not null default 'demo' check (workspace in ('demo', 'live')),
  payload jsonb not null
);

-- Existing installs: add the workspace column without losing data.
alter table public.reports
  add column if not exists workspace text not null default 'demo';

create index if not exists reports_status_idx on public.reports (status);
create index if not exists reports_zone_idx on public.reports (zone_id);
create index if not exists reports_category_idx on public.reports (category_id);
create index if not exists reports_created_at_idx on public.reports (created_at desc);
create index if not exists reports_workspace_idx on public.reports (workspace);

alter table public.reports enable row level security;

-- Public, read-only access powers the community impact log.
drop policy if exists "Public read reports" on public.reports;
create policy "Public read reports"
  on public.reports
  for select
  to anon, authenticated
  using (true);

-- The app writes with the service-role key, which bypasses RLS.
grant select on public.reports to anon, authenticated;
grant all on public.reports to service_role;
