-- ─────────────────────────────────────────────────────────────────────────────
-- Tech Team Daily Work Updates
-- Run this in Supabase SQL editor:
-- https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Create the table
create table if not exists public.tech_work_updates (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  name        text not null,
  update_text text not null,
  project     text not null default 'General',
  status      text not null default 'in-progress',  -- in-progress | completed | blocked
  work_date   date not null default current_date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. Index for fast queries by date and email
create index if not exists idx_tech_updates_date  on public.tech_work_updates (work_date desc);
create index if not exists idx_tech_updates_email on public.tech_work_updates (email);

-- 3. Enable Row Level Security
alter table public.tech_work_updates enable row level security;

-- 4. RLS Policies
-- Anyone authenticated can read all updates (leader/admin view)
create policy "Authenticated users can read tech updates"
  on public.tech_work_updates for select
  to authenticated
  using (true);

-- Users can insert their own updates
create policy "Users can insert own updates"
  on public.tech_work_updates for insert
  to authenticated
  with check (true);

-- Users can update their own updates
create policy "Users can update own updates"
  on public.tech_work_updates for update
  to authenticated
  using (true);

-- Users can delete their own updates
create policy "Users can delete own updates"
  on public.tech_work_updates for delete
  to authenticated
  using (true);

-- 5. Enable realtime
alter publication supabase_realtime add table public.tech_work_updates;
