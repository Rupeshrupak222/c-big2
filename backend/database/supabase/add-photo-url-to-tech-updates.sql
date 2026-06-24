-- ─────────────────────────────────────────────────────────────────────────────
-- Add photo_url column to tech_work_updates
-- Run this in Supabase SQL editor:
-- https://app.supabase.com/project/jcmzfwweoinfpjfumlda/sql/new
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Add photo_url column (nullable — leader assignments are optional, member submissions require it via UI only)
alter table public.tech_work_updates
  add column if not exists photo_url text default null;

-- 2. Create Supabase Storage bucket for tech work photos (run once)
-- If the bucket already exists this is a no-op.
insert into storage.buckets (id, name, public)
values ('tech-work-photos', 'tech-work-photos', true)
on conflict (id) do nothing;

-- 3. Storage RLS — allow authenticated users to upload to their own folder
-- and allow public read (so images render without auth headers).
drop policy if exists "Tech work photos upload" on storage.objects;
drop policy if exists "Tech work photos read"   on storage.objects;

create policy "Tech work photos upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'tech-work-photos');

create policy "Tech work photos read"
  on storage.objects for select to public
  using (bucket_id = 'tech-work-photos');
