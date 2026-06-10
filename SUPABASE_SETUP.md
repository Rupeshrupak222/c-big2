# Supabase Setup

This project is prepared for Supabase PostgreSQL plus Supabase Auth.

## Environment

Copy `frontend/.env.example` to `frontend/.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
DATABASE_URL=postgresql://...
```

Copy `backend/.env.example` to `backend/.env` if you run backend database code.

Do not expose Supabase secret/service-role keys in frontend code. Only `NEXT_PUBLIC_SUPABASE_*` publishable values belong in the browser.

## Auth

Frontend login now uses Supabase Auth email/password via `supabase.auth.signInWithPassword`.
Create the admin/team lead users in Supabase Auth before trying to sign in.

For local development only, when Supabase environment variables are not set, the app accepts these demo credentials:

```text
Admin:     admin@adyapan.com / Admin@12345
Team Lead: lead@adyapan.com  / Lead@12345
```

For production, create these users in Supabase Auth and use strong private passwords. The demo fallback is disabled in production.

## Database Security

The Prisma schema still uses PostgreSQL. After running migrations against Supabase, enable RLS with:

```sql
-- backend/database/supabase/rls.sql
```

Keep table policies restrictive until the app's admin/team-lead permissions are mapped to Supabase Auth safely. Store authorization roles in a private table or Supabase `app_metadata`, not user-editable metadata.
