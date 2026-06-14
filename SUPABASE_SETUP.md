# Supabase Setup

This project is prepared for Supabase PostgreSQL plus Supabase Auth.

## Environment

Copy `frontend/.env.example` to `frontend/.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://jcmzfwweoinfpjfumlda.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

Set the server-side Prisma connection string in the root `.env` file:

```env
DATABASE_URL="postgresql://postgres.jcmzfwweoinfpjfumlda:[PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres?schema=public"
```

This session-pooler URL works on IPv4-only networks. If the database password contains special characters like `/`, `#`, `@`, or `:`, URL-encode them before placing the password in `DATABASE_URL`.

Do not expose Supabase secret/service-role keys in frontend code. Only `NEXT_PUBLIC_SUPABASE_*` publishable values belong in the browser.

## Prisma

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run prisma:seed
npm run db:check
```

The backend DB connection health route is:

```text
GET /api/health/db
```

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

The Prisma schema uses Supabase PostgreSQL. After running migrations against Supabase, enable RLS with:

```bash
npx prisma db execute --file backend/database/supabase/rls.sql --schema prisma/schema.prisma
```

Keep table policies restrictive until the app's admin/team-lead permissions are mapped to Supabase Auth safely. Store authorization roles in a private table or Supabase `app_metadata`, not user-editable metadata.
