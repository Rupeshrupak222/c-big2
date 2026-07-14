-- Remove only the LAST (most recent duplicate) Adyapan CRM entry

-- Step 1: Check what entries exist
SELECT id, name, progress, status, created_at
FROM public.tech_projects
WHERE name = 'Adyapan CRM'
ORDER BY created_at DESC;

-- Step 2: Delete only the most recent entry
DELETE FROM public.tech_projects
WHERE id IN (
  SELECT id 
  FROM public.tech_projects 
  WHERE name = 'Adyapan CRM' 
  ORDER BY created_at DESC 
  LIMIT 1
);

-- Step 3: Verify only one entry remains
SELECT id, name, progress, status, created_at
FROM public.tech_projects
WHERE name = 'Adyapan CRM';
