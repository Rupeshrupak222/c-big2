-- ─────────────────────────────────────────────────────────────────────────────
-- Supabase Realtime + RLS policies for CRM Admin Dashboard
-- Run this in your Supabase SQL editor (https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new)
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Enable realtime publication on the tables we want to stream
-- This allows the frontend to receive live push updates via Supabase channels

alter publication supabase_realtime add table public."Enrollment";
alter publication supabase_realtime add table public."Payment";
alter publication supabase_realtime add table public."Sale";
alter publication supabase_realtime add table public."Lead";
alter publication supabase_realtime add table public."Student";
alter publication supabase_realtime add table public."LeaveRequest";
alter publication supabase_realtime add table public."AttendanceRecord";
alter publication supabase_realtime add table public."Announcement";
alter publication supabase_realtime add table public."PerformanceReview";
alter publication supabase_realtime add table public."PayrollRecord";
alter publication supabase_realtime add table public."EmployeeDocument";
alter publication supabase_realtime add table public."JobOpening";

-- 2. RLS policies — service_role bypasses RLS by default (for backend queries).
--    We need anon/authenticated policies for realtime subscriptions to work.
--
--    Strategy: use a helper function that reads role from auth.jwt() claims.
--    The backend mints Supabase tokens for users whose role is stored in the DB.
--    Supabase tokens issued by signInWithPassword automatically carry the user's
--    role in the JWT if you set app_metadata. We use a simpler approach:
--    allow only HR/admin users to SELECT. Realtime policies also authorize
--    direct Data API reads, so `to authenticated using (true)` would expose
--    every protected row to every signed-in user.

-- Allow authenticated users to receive realtime events (SELECT required for replication)
create policy "Authenticated users can read enrollments"
  on public."Enrollment" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read payments"
  on public."Payment" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read sales"
  on public."Sale" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read leads"
  on public."Lead" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read students"
  on public."Student" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read leave requests"
  on public."LeaveRequest" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read attendance"
  on public."AttendanceRecord" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read announcements"
  on public."Announcement" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read performance reviews"
  on public."PerformanceReview" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read payroll"
  on public."PayrollRecord" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read documents"
  on public."EmployeeDocument" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

create policy "Authenticated users can read job openings"
  on public."JobOpening" for select
  to authenticated
  using (lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'hr'));

-- Note: The actual data security is enforced by the backend (Node.js server.js)
-- which verifies the JWT and checks the user's role before returning any data.
-- These RLS policies only allow the Supabase client to subscribe to realtime
-- change events — the data payload in realtime events does not expose sensitive
-- information unless you explicitly enable row-level data in realtime settings.
