# 🚀 Local Setup Guide — Adyapan CRM

> Follow this step-by-step to get the app running on a fresh machine after cloning.

---

## Prerequisites

Make sure these are installed first:

| Tool | Version | Download |
|------|---------|----------|
| Node.js | v18+ | https://nodejs.org |
| Git | latest | https://git-scm.com |
| npm | comes with Node | — |

Verify:
```bash
node -v
npm -v
git --version
```

---

## Step 1 — Clone the Repo

```bash
git clone <your-repo-url> CRMadyapan
cd CRMadyapan
```

---

## Step 2 — Set Up Environment Files

You need **3 `.env` files**. Get the actual values from your team lead / existing `.env` files.

### 2a. Root `.env` (used by Prisma CLI at root level)

Create `CRMadyapan/.env` — copy from `.env.example`:

```env
# Database
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@[SESSION_POOLER_HOST]:5432/postgres?schema=public"

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxxxxxxxxx

# Cashfree (use sandbox for local dev)
CASHFREE_APP_ID=
CASHFREE_SECRET_KEY=
CASHFREE_WEBHOOK_SECRET=
CASHFREE_ENV=sandbox
CASHFREE_RETURN_URL=http://localhost:3000/pay/register/success
CASHFREE_NOTIFY_URL=http://localhost:4000/api/cashfree/webhook
NEXT_PUBLIC_CASHFREE_ENV=sandbox

# Firebase
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com

# URLs
NEXT_PUBLIC_APP_URL=http://localhost:3000
FRONTEND_PUBLIC_URL=http://localhost:3000
BACKEND_API_URL=http://127.0.0.1:4000/api

# Server
PORT=4000
NODE_ENV=development
CORS_ORIGIN=
```

---

### 2b. Backend `.env` (used by Express server)

Create `CRMadyapan/backend/.env` — copy from `backend/.env.example`:

```env
PORT=4000
NODE_ENV=development

DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@[SESSION_POOLER_HOST]:5432/postgres?schema=public"

JWT_SECRET=replace-with-a-long-random-secret

# CORS — leave empty to allow all origins in dev
CORS_ALLOWED_ORIGINS=

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...your-service-role-key

# Firebase Admin
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Cashfree (sandbox for local)
CASHFREE_APP_ID=
CASHFREE_SECRET_KEY=
CASHFREE_WEBHOOK_SECRET=replace-with-cashfree-webhook-secret
CASHFREE_ENV=sandbox
CASHFREE_RETURN_URL=http://localhost:3000/pay/register/success
CASHFREE_NOTIFY_URL=http://localhost:4000/api/cashfree/webhook
```

---

### 2c. Frontend `.env.local` (used by Next.js)

Create `CRMadyapan/frontend/.env.local` — copy from `frontend/.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here

# API URL — keep as /api, Next.js proxies to backend
NEXT_PUBLIC_API_URL=/api
BACKEND_API_URL=http://127.0.0.1:4000/api

# Database (server-side only — do NOT prefix with NEXT_PUBLIC_)
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.your-project.supabase.co:5432/postgres?schema=public"
```

---

## Step 3 — Install Dependencies

Run these from the **project root**:

```bash
# Root dependencies (Prisma CLI, etc.)
npm install

# Backend dependencies
cd backend
npm install
cd ..

# Frontend dependencies
cd frontend
npm install
cd ..
```

Or all at once from root:

```bash
npm install & cd backend & npm install & cd .. & cd frontend & npm install & cd ..
```

---

## Step 4 — Generate Prisma Client

```bash
# From project root — generates both root + backend Prisma clients
npm run prisma:generate
```

---

## Step 5 — Run the App

Open **two terminals**:

**Terminal 1 — Backend** (Express on port 4000):
```bash
cd backend
npm run dev
```

You should see: `Server running on port 4000`

**Terminal 2 — Frontend** (Next.js on port 3000):
```bash
cd frontend
npm run dev
```

You should see: `Ready on http://localhost:3000`

**Or use the root dev script** (starts both together):
```bash
npm run dev
```

---

## Step 6 — Open the App

- Frontend: http://localhost:3000
- Backend API: http://localhost:4000/api

---

## Troubleshooting

### `Cannot connect to database`
- Check `DATABASE_URL` in both root `.env` and `backend/.env`
- Make sure Supabase project is active and not paused

### `Module not found` errors
- Run `npm install` inside the folder that's failing (`backend/` or `frontend/`)

### `Prisma Client not generated`
```bash
npm run prisma:generate
```

### Backend starts but frontend shows API errors
- Confirm backend is running on port 4000
- Check `BACKEND_API_URL=http://127.0.0.1:4000/api` in `frontend/.env.local`

### `FIREBASE_PRIVATE_KEY` errors
- The private key must keep `\n` literal newlines inside double quotes, e.g.:
  ```
  FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nABC123...\n-----END PRIVATE KEY-----\n"
  ```

### Port already in use
```bash
# Find what's on port 4000 (Windows)
netstat -ano | findstr :4000
# Kill it
taskkill /PID <PID> /F
```

---

## Quick Reference — Key Files

| File | Purpose |
|------|---------|
| `.env` (root) | Prisma CLI + shared config |
| `backend/.env` | Express backend config |
| `frontend/.env.local` | Next.js frontend config |
| `backend/server.js` | Backend entry point |
| `frontend/` | Next.js app |
| `backend/database/prisma/schema.prisma` | DB schema |

---

## Notes

- **Never commit `.env` files** — they are in `.gitignore`
- For production setup, see `AWS_DEPLOY.md` and `DEPLOYMENT.md`
- Database is hosted on **Supabase** — you don't need a local Postgres instance
- Cashfree payments work in sandbox mode without real keys
