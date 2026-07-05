-- ─────────────────────────────────────────────────────────────────────────────
-- Add submitted_for_review column to tech_work_updates
-- Run this in Supabase SQL editor:
-- https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Add submitted_for_review flag (nullable boolean, default false)
alter table public.tech_work_updates
  add column if not exists submitted_for_review boolean not null default false;

-- 2. Index for fast queries by review status
create index if not exists idx_tech_updates_review
  on public.tech_work_updates (submitted_for_review)
  where submitted_for_review = true;
