-- Supabase RLS starter for the Prisma tables in prisma/schema.prisma.
-- Run this after applying Prisma migrations.
-- Keep policies restrictive until the app's real per-role data model is wired.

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

-- The application currently reads CRM data through server-side code or mock data.
-- Add SELECT/INSERT/UPDATE/DELETE policies only after mapping Supabase auth.users
-- to CRM roles with a private profile table or auth app_metadata.
