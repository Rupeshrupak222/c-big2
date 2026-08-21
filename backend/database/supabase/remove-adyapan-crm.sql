-- Remove only the LAST (most recent) Adyapan CRM project entry from database

-- First, check what entries exist
SELECT id, name, progress, status, created_at
FROM public.tech_projects
WHERE name = 'Adyapan CRM'
ORDER BY created_at DESC;

-- Delete only the most recent entry (you can modify the id based on the SELECT result above)
-- Option 1: Delete by most recent created_at
DELETE FROM public.tech_projects
WHERE id IN (
  SELECT id 
  FROM public.tech_projects 
  WHERE name = 'Adyapan CRM' 
  ORDER BY created_at DESC 
  LIMIT 1
);

-- Verify only one entry remains
SELECT id, name, progress, status, created_at
FROM public.tech_projects
WHERE name = 'Adyapan CRM';

