-- ═══════════════════════════════════════════════════════════════════════════════
-- Supabase Row Level Security (RLS) Policies
-- Adyapan CRM
--
-- STRATEGY:
-- • The backend uses the SERVICE_ROLE key (bypasses RLS) for all server-side ops.
-- • These policies protect against DIRECT client-side Supabase access (anon key).
-- • Defence-in-depth: even if someone obtains the anon key, they cannot read/write
--   data unless they have a valid Supabase Auth session matching these rules.
--
-- HOW IT WORKS:
-- auth.uid() = the logged-in Supabase user's UUID
-- auth.email() = the logged-in user's email (used to match CRM "User" table)
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─── Enable RLS on all tables ─────────────────────────────────────────────────
alter table if exists public."Team" enable row level security;
alter table if exists public."User" enable row level security;
alter table if exists public."Student" enable row level security;
alter table if exists public."Course" enable row level security;
alter table if exists public."Enrollment" enable row level security;
alter table if exists public."Lead" enable row level security;
alter table if exists public."Sale" enable row level security;
alter table if exists public."Payment" enable row level security;
alter table if exists public."EmployeeProfile" enable row level security;
alter table if exists public."AttendanceRecord" enable row level security;
alter table if exists public."LeaveRequest" enable row level security;
alter table if exists public."JobOpening" enable row level security;
alter table if exists public."JobApplication" enable row level security;
alter table if exists public."PayrollRecord" enable row level security;
alter table if exists public."EmployeeDocument" enable row level security;
alter table if exists public."PerformanceReview" enable row level security;
alter table if exists public."Announcement" enable row level security;
alter table if exists public."HRSetting" enable row level security;

-- ─── Helper: Check if current user is an ADMIN or HR in the CRM ──────────────
-- Uses email match between Supabase auth and CRM User table.
create or replace function public.is_crm_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public."User"
    where email = lower(auth.email())
      and "isActive" = true
      and role in ('ADMIN', 'HR')
  );
$$;

-- ─── Helper: Get the CRM User ID for the current Supabase user ───────────────
create or replace function public.current_crm_user_id()
returns text
language sql
security definer
stable
as $$
  select id from public."User"
  where email = lower(auth.email())
    and "isActive" = true
  limit 1;
$$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- POLICIES
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─── User table ───────────────────────────────────────────────────────────────
-- Users can read their own record. Admins can read all.
create policy "Users can read own profile"
  on public."User" for select
  using (email = lower(auth.email()) or public.is_crm_admin());

-- No direct inserts/updates/deletes from client — backend handles this via service role
create policy "No direct user modifications"
  on public."User" for all
  using (false)
  with check (false);

-- ─── Team table ───────────────────────────────────────────────────────────────
create policy "Authenticated users can read teams"
  on public."Team" for select
  using (auth.uid() is not null);

create policy "No direct team modifications"
  on public."Team" for all
  using (false)
  with check (false);

-- ─── Lead table ───────────────────────────────────────────────────────────────
-- Users can see leads assigned to them. Admins see all.
create policy "Users can read own leads"
  on public."Lead" for select
  using (
    "assignedToId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct lead modifications"
  on public."Lead" for all
  using (false)
  with check (false);

-- ─── Student table ────────────────────────────────────────────────────────────
create policy "Authenticated can read students"
  on public."Student" for select
  using (auth.uid() is not null);

create policy "No direct student modifications"
  on public."Student" for all
  using (false)
  with check (false);

-- ─── Course table ─────────────────────────────────────────────────────────────
create policy "Anyone authenticated can read courses"
  on public."Course" for select
  using (auth.uid() is not null);

create policy "No direct course modifications"
  on public."Course" for all
  using (false)
  with check (false);

-- ─── Enrollment table ─────────────────────────────────────────────────────────
create policy "Users can read related enrollments"
  on public."Enrollment" for select
  using (
    "salespersonId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct enrollment modifications"
  on public."Enrollment" for all
  using (false)
  with check (false);

-- ─── Sale table ───────────────────────────────────────────────────────────────
create policy "Users can read own sales"
  on public."Sale" for select
  using (
    "salespersonId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct sale modifications"
  on public."Sale" for all
  using (false)
  with check (false);

-- ─── Payment table ────────────────────────────────────────────────────────────
create policy "Users can read related payments"
  on public."Payment" for select
  using (
    "recordedById" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct payment modifications"
  on public."Payment" for all
  using (false)
  with check (false);

-- ─── AttendanceRecord ─────────────────────────────────────────────────────────
create policy "Users can read own attendance"
  on public."AttendanceRecord" for select
  using (
    "userId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct attendance modifications"
  on public."AttendanceRecord" for all
  using (false)
  with check (false);

-- ─── LeaveRequest ─────────────────────────────────────────────────────────────
create policy "Users can read own leave requests"
  on public."LeaveRequest" for select
  using (
    "userId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct leave modifications"
  on public."LeaveRequest" for all
  using (false)
  with check (false);

-- ─── EmployeeProfile ──────────────────────────────────────────────────────────
create policy "Users can read own profile"
  on public."EmployeeProfile" for select
  using (
    "userId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct profile modifications"
  on public."EmployeeProfile" for all
  using (false)
  with check (false);

-- ─── EmployeeDocument ─────────────────────────────────────────────────────────
create policy "Users can read own documents"
  on public."EmployeeDocument" for select
  using (
    "userId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct document modifications"
  on public."EmployeeDocument" for all
  using (false)
  with check (false);

-- ─── PayrollRecord ────────────────────────────────────────────────────────────
create policy "Users can read own payroll"
  on public."PayrollRecord" for select
  using (
    "userId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct payroll modifications"
  on public."PayrollRecord" for all
  using (false)
  with check (false);

-- ─── PerformanceReview ────────────────────────────────────────────────────────
create policy "Users can read own reviews"
  on public."PerformanceReview" for select
  using (
    "userId" = public.current_crm_user_id()
    or public.is_crm_admin()
  );

create policy "No direct review modifications"
  on public."PerformanceReview" for all
  using (false)
  with check (false);

-- ─── JobOpening ───────────────────────────────────────────────────────────────
create policy "Anyone authenticated can read job openings"
  on public."JobOpening" for select
  using (auth.uid() is not null);

create policy "No direct job opening modifications"
  on public."JobOpening" for all
  using (false)
  with check (false);

-- ─── JobApplication ───────────────────────────────────────────────────────────
create policy "Admins can read applications"
  on public."JobApplication" for select
  using (public.is_crm_admin());

create policy "No direct application modifications"
  on public."JobApplication" for all
  using (false)
  with check (false);

-- ─── Announcement ─────────────────────────────────────────────────────────────
create policy "Anyone authenticated can read announcements"
  on public."Announcement" for select
  using (auth.uid() is not null);

create policy "No direct announcement modifications"
  on public."Announcement" for all
  using (false)
  with check (false);

-- ─── HRSetting ────────────────────────────────────────────────────────────────
create policy "Anyone authenticated can read HR settings"
  on public."HRSetting" for select
  using (auth.uid() is not null);

create policy "No direct HR setting modifications"
  on public."HRSetting" for all
  using (false)
  with check (false);
