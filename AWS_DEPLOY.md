# Adyapan CRM — AWS Deployment Guide

## Architecture
```
Internet → ALB (port 80/443) → EC2 (Nginx) → Next.js :3000
                                            → Node.js Backend :4000
Database → Supabase PostgreSQL (existing)
```

## EC2 Setup (Ubuntu 22.04 LTS, t3.medium recommended)

### 1. Launch EC2
- AMI: Ubuntu Server 22.04 LTS
- Instance: t3.medium (2 vCPU, 4GB RAM) minimum
- Storage: 20GB gp3
- Security Group inbound: 22 (SSH), 80 (HTTP), 443 (HTTPS)
- Elastic IP: Assign one

### 2. Connect & Install Dependencies
```bash
ssh -i your-key.pem ubuntu@YOUR_EC2_IP

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2, Nginx
sudo npm install -g pm2
sudo apt install -y nginx

# Install Git
sudo apt install -y git
```

### 3. Clone & Configure
```bash
cd /home/ubuntu
git clone https://github.com/YOUR_ORG/CRMadyapan.git
cd CRMadyapan

# Create production .env
cp .env.example .env
nano .env   # Fill in all values (see Environment Variables below)

# Install backend deps
cd backend && npm ci --only=production && cd ..

# Install frontend deps & build
cd frontend
npm ci
npm run build
cd ..

# Generate Prisma client
cd backend
npx prisma generate --schema=database/prisma/schema.prisma
cd ..

# Create logs directory
mkdir -p logs
```

### 4. Start with PM2
```bash
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup   # Follow the printed command to enable auto-start
```

### 5. Configure Nginx
```bash
sudo cp nginx/adyapan.conf /etc/nginx/sites-available/adyapan
sudo ln -s /etc/nginx/sites-available/adyapan /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Edit domain in nginx config
sudo nano /etc/nginx/sites-available/adyapan
# Replace: your-domain.com → your actual domain

sudo nginx -t
sudo systemctl reload nginx
sudo systemctl enable nginx
```

### 6. SSL with Certbot (HTTPS)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
# Certbot auto-configures Nginx for HTTPS
```

---

## Option B: Docker Deployment

### Prerequisites
```bash
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker ubuntu
```

### Deploy
```bash
# Copy .env to server, then:
docker compose up -d --build

# View logs
docker compose logs -f

# Update deployment
git pull
docker compose up -d --build --no-deps backend
docker compose up -d --build --no-deps frontend
```

---

## Environment Variables (.env)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxxx

# Backend
DATABASE_URL=postgresql://postgres.xxxxx:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres
PORT=4000
BACKEND_API_URL=http://127.0.0.1:4000/api

# Cashfree
CASHFREE_APP_ID=your_app_id
CASHFREE_SECRET_KEY=your_secret
CASHFREE_WEBHOOK_SECRET=your_webhook_secret
CASHFREE_ENV=production
CASHFREE_RETURN_URL=https://your-domain.com/pay/register/success
CASHFREE_NOTIFY_URL=https://your-domain.com/api/cashfree/webhook

# Firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com

# App
NEXT_PUBLIC_APP_URL=https://your-domain.com
FRONTEND_PUBLIC_URL=https://your-domain.com
NODE_ENV=production
```

---

## AWS-Specific Checks

### ✅ What's Ready
- `output: 'standalone'` added to next.config.js — optimized Docker image
- PM2 ecosystem config with auto-restart and memory limits
- Nginx reverse proxy with rate limiting and security headers
- Dockerfiles for both frontend and backend
- Body size limit in backend (10MB)
- Rate limiting built into backend (200 req/min)
- Health check endpoint at `/api/health`
- All secrets in `.env` (not hardcoded)

### ⚠️ Before Go-Live
1. **Run Prisma migration**: `npx prisma migrate deploy` on first deploy
2. **Set CASHFREE_ENV=production** in .env
3. **Configure Cashfree webhook URL** in Cashfree dashboard → `https://your-domain.com/api/cashfree/webhook`
4. **Apply Supabase RLS** from `backend/database/supabase/realtime-and-rls.sql`
5. **Restrict CORS**: Change `Access-Control-Allow-Origin: *` to your domain in server.js
6. **Firewall**: Block ports 3000 and 4000 from public — only allow through Nginx on 80/443
   ```bash
   sudo ufw allow 22
   sudo ufw allow 80
   sudo ufw allow 443
   sudo ufw deny 3000
   sudo ufw deny 4000
   sudo ufw enable
   ```

### 📊 Recommended Instance Sizing
| Load | Instance | Monthly Cost (approx) |
|------|----------|----------------------|
| Up to 50 users | t3.small | ~$15/mo |
| Up to 200 users | t3.medium | ~$30/mo |
| 200+ users | t3.large | ~$60/mo |

### 🔄 Update Deployment
```bash
cd /home/ubuntu/CRMadyapan
git pull
cd frontend && npm ci && npm run build && cd ..
cd backend && npm ci && cd ..
pm2 reload ecosystem.config.js --env production
```
