-- ─────────────────────────────────────────────────────────────────────────────
-- Student Feedback Table
-- Run in: https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.student_feedback (
  id               uuid primary key default gen_random_uuid(),
  enrollment_id    text not null,
  student_name     text not null,
  student_mobile   text not null,
  course_name      text not null,
  poc_name         text not null,          -- POC (Sales person) name
  poc_email        text default '',        -- POC email to notify
  rating           int not null check (rating >= 1 and rating <= 5),
  feedback_text    text default '',
  category         text default 'General', -- General | Course Quality | Support | Payment | Other
  given_by         text not null,          -- Operations team member name
  given_by_email   text default '',
  read_by_poc      boolean default false,
  created_at       timestamptz not null default now()
);

create index if not exists idx_feedback_poc_email     on public.student_feedback (poc_email);
create index if not exists idx_feedback_enrollment    on public.student_feedback (enrollment_id);
create index if not exists idx_feedback_created       on public.student_feedback (created_at desc);
create index if not exists idx_feedback_read_by_poc   on public.student_feedback (read_by_poc);

alter table public.student_feedback enable row level security;

drop policy if exists "Feedback read"   on public.student_feedback;
drop policy if exists "Feedback insert" on public.student_feedback;
drop policy if exists "Feedback update" on public.student_feedback;

create policy "Feedback read"
  on public.student_feedback for select to authenticated using (true);

create policy "Feedback insert"
  on public.student_feedback for insert to authenticated with check (true);

create policy "Feedback update"
  on public.student_feedback for update to authenticated using (true) with check (true);

-- Realtime
do $$
begin
  alter publication supabase_realtime add table public.student_feedback;
exception when others then null;
end;
$$;
