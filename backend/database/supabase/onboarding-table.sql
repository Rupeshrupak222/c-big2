-- ─────────────────────────────────────────────────────────────────────────────
-- Onboarding Candidates Table
-- Run in: https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.onboarding_candidates (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  email            text default '',
  phone            text default '',
  role             text default '',
  department       text default '',
  location         text default '',
  employment_type  text default 'FULL_TIME',
  salary           text default '',
  joining_date     date,
  offer_sent_date  date,
  status           text not null default 'PENDING',
  checklist        jsonb not null default '{}'::jsonb,
  notes            text default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Indexes
create index if not exists idx_onboarding_status  on public.onboarding_candidates (status);
create index if not exists idx_onboarding_created on public.onboarding_candidates (created_at desc);

-- RLS
alter table public.onboarding_candidates enable row level security;

drop policy if exists "HR can read onboarding"   on public.onboarding_candidates;
drop policy if exists "HR can insert onboarding"  on public.onboarding_candidates;
drop policy if exists "HR can update onboarding"  on public.onboarding_candidates;
drop policy if exists "HR can delete onboarding"  on public.onboarding_candidates;

-- All authenticated HR/admin users can read, write, update, delete
create policy "HR can read onboarding"
  on public.onboarding_candidates for select to authenticated
  using (true);

create policy "HR can insert onboarding"
  on public.onboarding_candidates for insert to authenticated
  with check (true);

create policy "HR can update onboarding"
  on public.onboarding_candidates for update to authenticated
  using (true) with check (true);

create policy "HR can delete onboarding"
  on public.onboarding_candidates for delete to authenticated
  using (true);

-- Realtime
do $$
begin
  alter publication supabase_realtime add table public.onboarding_candidates;
exception when others then null;
end;
$$;
