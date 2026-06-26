-- ─────────────────────────────────────────────────────────────────────────────
-- Tech Team Direct Messages
-- Run this in Supabase SQL editor:
-- https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.tech_messages (
  id          uuid primary key default gen_random_uuid(),
  from_email  text not null,
  from_name   text not null,
  to_email    text not null,
  message     text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists idx_tech_messages_to   on public.tech_messages (to_email);
create index if not exists idx_tech_messages_from on public.tech_messages (from_email);
create index if not exists idx_tech_messages_date on public.tech_messages (created_at desc);

alter table public.tech_messages enable row level security;

-- Users can send messages (insert where from_email = their email)
create policy "tech_messages_insert"
  on public.tech_messages for insert to authenticated
  with check (lower(from_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Users can read messages sent to them or by them
create policy "tech_messages_select"
  on public.tech_messages for select to authenticated
  using (
    lower(to_email)   = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(from_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr', 'tech_lead')
  );

-- Users can mark their own received messages as read
create policy "tech_messages_update"
  on public.tech_messages for update to authenticated
  using (lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Enable realtime
alter publication supabase_realtime add table public.tech_messages;
