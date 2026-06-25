# Adyapan CRM — Production Deployment Guide

## Stack
| Layer | Service |
|-------|---------|
| Frontend | Vercel |
| Backend | AWS EC2 — `http://65.0.18.59` (Node.js + PM2 + Nginx) |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| File Storage | Firebase + Supabase Storage |
| Payments | Cashfree (Production) |

---

## STEP 1 — Deploy Backend on AWS EC2

### 1.1 Launch EC2 Instance
1. Go to **AWS Console → EC2 → Launch Instance**
2. Choose **Ubuntu 22.04 LTS** (free tier eligible: t2.micro, recommended: t3.small)
3. Instance type: `t3.small` or higher (Node.js + Prisma needs >1GB RAM)
4. Storage: 20GB GP3
5. Security Group — open these ports:
   - `22` (SSH) — your IP only
   - `80` (HTTP) — 0.0.0.0/0
   - `443` (HTTPS) — 0.0.0.0/0
   - `4000` — 0.0.0.0/0 (only if not using Nginx; disable once Nginx is up)
6. Create and download your `.pem` key pair
7. Assign an **Elastic IP** (AWS EC2 → Elastic IPs → Allocate → Associate)

### 1.2 Point Your Backend Domain to EC2
- In your DNS provider (GoDaddy/Cloudflare/etc.) add an **A record**:
  - Name: `api` (or `backend`)
  - Value: your EC2 Elastic IP
- Example: `api.adyapan.com → 13.xxx.xxx.xxx`

### 1.3 SSH into EC2 and Run Setup
```bash
# Connect to your EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Download and run the setup script
curl -o aws-setup.sh https://raw.githubusercontent.com/Rupeshrupak222/CRMadyapan/main/backend/scripts/aws-setup.sh
chmod +x aws-setup.sh
sudo ./aws-setup.sh
```

### 1.4 Clone the Repo and Configure
```bash
cd /var/www
sudo git clone https://github.com/Rupeshrupak222/CRMadyapan.git adyapan-backend
sudo chown -R ubuntu:ubuntu /var/www/adyapan-backend
cd /var/www/adyapan-backend/backend

# Install dependencies
npm ci --omit=dev

# Generate Prisma client
npx prisma generate --schema=database/prisma/schema.prisma
```

### 1.5 Create Production .env File
```bash
cd /var/www/adyapan-backend/backend
cp .env.production.example .env
nano .env   # Fill in all values
```

Fill in every value — see `.env.production.example` for the full list.

### 1.6 Run DB Migrations
```bash
npx prisma migrate deploy --schema=database/prisma/schema.prisma
```

### 1.7 Start with PM2
```bash
mkdir -p logs
pm2 start ecosystem.config.js
pm2 save
pm2 startup   # Follow the printed command to enable auto-start on reboot
```

### 1.8 Enable HTTPS with Nginx + Certbot
```bash
# Edit Nginx config to set your domain
sudo nano /etc/nginx/sites-available/adyapan-backend
# Change: server_name your-backend-domain.com;

# Reload Nginx
sudo nginx -t && sudo systemctl reload nginx

# Get SSL certificate
sudo certbot --nginx -d api.adyapan.com
```

### 1.9 Test the Backend
```bash
curl https://api.adyapan.com/health
# Expected: {"status":"ok","service":"Adyapan CRM backend","timestamp":"..."}
```

---

## STEP 2 — Deploy Frontend on Vercel

### 2.1 Import Project
1. Go to [vercel.com](https://vercel.com) → **New Project**
2. Import from GitHub: `Rupeshrupak222/CRMadyapan`
3. **Root Directory**: Set to `frontend`
4. Framework: **Next.js** (auto-detected)
5. Click **Deploy** (will fail — we need env vars first)

### 2.2 Add Environment Variables
Go to **Vercel Dashboard → Your Project → Settings → Environment Variables**

Add all of these for **Production** environment:

| Variable | Value |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGci...` |
| `NEXT_PUBLIC_API_URL` | `/api` |
| `NEXT_PUBLIC_CASHFREE_ENV` | `production` |
| `BACKEND_API_URL` | `http://65.0.18.59/api` ← your AWS EC2 backend |
| `DATABASE_URL` | Supabase connection string |

### 2.3 Point Your Frontend Domain
1. Vercel Dashboard → Project → Settings → Domains
2. Add `adyapan.com` or `crm.adyapan.com`
3. Follow Vercel's DNS instructions

### 2.4 Redeploy
After adding env vars: **Vercel Dashboard → Deployments → Redeploy**

---

## STEP 3 — Configure Cashfree for Production

1. Log in to [Cashfree Merchant Dashboard](https://merchant.cashfree.com)
2. Switch from **Test** to **Production** mode
3. Copy Production App ID and Secret Key
4. Update backend `.env`:
   ```
   CASHFREE_ENV=production
   CASHFREE_APP_ID=your_prod_app_id
   CASHFREE_SECRET_KEY=your_prod_secret
   CASHFREE_RETURN_URL=https://adyapan.com/pay/register/success
   CASHFREE_NOTIFY_URL=https://api.adyapan.com/api/cashfree/webhook
   FRONTEND_PUBLIC_URL=https://adyapan.com
   ```
5. In Cashfree dashboard, add webhook URL: `https://api.adyapan.com/api/cashfree/webhook`

---

## STEP 4 — GitHub Actions Auto-Deploy (Optional)

### Add GitHub Secrets
Go to: **GitHub → Repo → Settings → Secrets and variables → Actions**

| Secret | Value |
|--------|-------|
| `EC2_HOST` | Your EC2 Elastic IP |
| `EC2_USERNAME` | `ubuntu` |
| `EC2_SSH_KEY` | Contents of your `.pem` file |
| `VERCEL_TOKEN` | From vercel.com → Account Settings → Tokens |

After this, every push to `main` will:
- Auto-deploy backend changes to AWS EC2
- Auto-deploy frontend changes to Vercel

---

## STEP 5 — Firebase Setup for Production

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Project Settings → Service Accounts → **Generate new private key**
3. From the downloaded JSON, copy:
   - `project_id` → `FIREBASE_PROJECT_ID`
   - `client_email` → `FIREBASE_CLIENT_EMAIL`
   - `private_key` → `FIREBASE_PRIVATE_KEY` (keep the `\n` newlines!)
4. Set these in your EC2 `.env` file

> ⚠️ When pasting `FIREBASE_PRIVATE_KEY` into a `.env` file, wrap it in double quotes:
> ```
> FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQ...\n-----END PRIVATE KEY-----\n"
> ```

---

## STEP 6 — Supabase Production Setup

1. In Supabase dashboard → **Authentication → URL Configuration**
   - Site URL: `https://adyapan.com`
   - Redirect URLs: add `https://adyapan.com/**`
2. Run any pending SQL migrations from `backend/database/supabase/`
3. Enable **RLS** (Row Level Security) — `backend/database/supabase/rls.sql`
4. Enable **Realtime** — `backend/database/supabase/realtime-and-rls.sql`

---

## Health Check URLs (after deploy)

| Service | URL |
|---------|-----|
| Backend health | `https://api.adyapan.com/health` |
| Backend DB check | `https://api.adyapan.com/api/health/db` |
| Frontend | `https://adyapan.com` |

---

## Quick Reference — Common Issues

**Cashfree webhook not receiving?**
- Ensure `CASHFREE_NOTIFY_URL` is HTTPS and publicly accessible
- Check Cashfree dashboard → Developer → Webhooks for delivery logs

**Firebase private key error?**
- Make sure `\n` in the key are literal backslash-n, not real newlines
- Wrap the entire key in double quotes in `.env`

**Prisma can't connect to DB?**
- Use the **Session Pooler** URL from Supabase (port 5432), not the direct connection
- Format: `postgresql://postgres.[ref]:[password]@[pooler-host]:5432/postgres?schema=public`

**Next.js can't reach backend?**
- Verify `BACKEND_API_URL` is set correctly in Vercel env vars
- Test: `curl https://api.adyapan.com/health`
