-- This will remove the last Adyapan CRM project (the one showing as "Live" at the bottom)

DELETE FROM public.tech_projects
WHERE name = 'Adyapan CRM';

-- This removes all Adyapan CRM entries from the database
-- After running this, refresh the page and only the hardcoded Adyapan CRM will show
