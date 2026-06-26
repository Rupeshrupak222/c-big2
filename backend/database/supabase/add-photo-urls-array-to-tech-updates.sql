-- ─────────────────────────────────────────────────────────────────────────────
-- Add photo_urls (array) column to tech_work_updates
-- This supports multiple photo uploads per update.
-- Run this in Supabase SQL editor:
-- https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Add photo_urls column (nullable jsonb array of URLs)
alter table public.tech_work_updates
  add column if not exists photo_urls jsonb default null;

-- 2. Backfill: copy existing single photo_url into the new array column
--    (only for rows that have a photo_url but no photo_urls yet)
update public.tech_work_updates
  set photo_urls = jsonb_build_array(photo_url)
  where photo_url is not null
    and (photo_urls is null or photo_urls = 'null'::jsonb);

-- 3. Also ensure progress_photo_url column exists (may have been missed)
alter table public.tech_work_updates
  add column if not exists progress_photo_url text default null;
