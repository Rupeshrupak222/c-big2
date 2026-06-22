-- ─────────────────────────────────────────────────────────────────────────────
-- FIX: Ensure tech_work_updates table exists with ALL required columns
-- Run this in Supabase SQL editor:
-- https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Create table if it doesn't exist (safe to run multiple times)
create table if not exists public.tech_work_updates (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  name        text not null,
  update_text text not null,
  project     text not null default 'General',
  status      text not null default 'in-progress',
  work_date   date not null default current_date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. Add progress column if missing (safe to run multiple times)
alter table public.tech_work_updates
  add column if not exists progress int not null default 0;

-- 3. Add replies column if missing (safe to run multiple times)
alter table public.tech_work_updates
  add column if not exists replies jsonb not null default '[]'::jsonb;

-- 4. Indexes
create index if not exists idx_tech_updates_date  on public.tech_work_updates (work_date desc);
create index if not exists idx_tech_updates_email on public.tech_work_updates (email);

-- 5. Enable RLS
alter table public.tech_work_updates enable row level security;

-- 6. RLS Policies (drop and recreate to ensure they exist)
drop policy if exists "Authenticated users can read tech updates"  on public.tech_work_updates;
drop policy if exists "Users can insert own updates"               on public.tech_work_updates;
drop policy if exists "Users can update own updates"               on public.tech_work_updates;
drop policy if exists "Users can delete own updates"               on public.tech_work_updates;
drop policy if exists "Allow all authenticated"                    on public.tech_work_updates;
drop policy if exists "Tech work updates read policy" on public.tech_work_updates;
drop policy if exists "Tech work updates insert policy" on public.tech_work_updates;
drop policy if exists "Tech work updates update policy" on public.tech_work_updates;
drop policy if exists "Tech work updates delete policy" on public.tech_work_updates;

-- `app_metadata` is server-managed. Never use user_metadata in authorization
-- policies because an authenticated user can change it themselves.
create policy "Tech work updates read policy"
  on public.tech_work_updates for select to authenticated
  using (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr', 'tech_lead')
  );

create policy "Tech work updates insert policy"
  on public.tech_work_updates for insert to authenticated
  with check (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr', 'tech_lead')
  );

create policy "Tech work updates update policy"
  on public.tech_work_updates for update to authenticated
  using (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr', 'tech_lead')
  )
  with check (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr', 'tech_lead')
  );

create policy "Tech work updates delete policy"
  on public.tech_work_updates for delete to authenticated
  using (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr', 'tech_lead')
  );

-- 7. Enable realtime (ignore error if already added)
do $$
begin
  alter publication supabase_realtime add table public.tech_work_updates;
exception when others then
  -- already added, ignore
end;
$$;
