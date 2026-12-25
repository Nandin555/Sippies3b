-- Run in the intended Supabase project's SQL editor. Private server-only table.
create table if not exists public.sippies3b_cache (
  season integer primary key check (season between 1955 and 2100),
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.sippies3b_cache enable row level security;
revoke all on table public.sippies3b_cache from anon, authenticated;
grant select, insert, update on table public.sippies3b_cache to service_role;
