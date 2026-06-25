#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════
# Adyapan CRM — EC2 Backend Deploy Script
#
# Usage (first-time setup on a fresh Ubuntu 22.04 EC2):
#   chmod +x ec2-deploy.sh && sudo ./ec2-deploy.sh
#
# BEFORE running: manually create /var/www/adyapan-backend/backend/.env
# with your real secrets (see backend/.env.production.example for reference).
# This script will NOT overwrite an existing .env file.
# ═══════════════════════════════════════════════════════════════════════════
set -e

EC2_IP="13.234.213.148"
APP_DIR="/var/www/adyapan-backend"
REPO_URL="https://github.com/Rupeshrupak222/CRMadyapan.git"
NGINX_CONF="/etc/nginx/sites-available/adyapan-backend"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║   Adyapan CRM — EC2 Backend Setup Script     ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ── 1. System update ─────────────────────────────────────────────────────────
echo "→ [1/9] Updating system packages..."
apt-get update -qq
apt-get upgrade -y -qq

# ── 2. Install Node.js 20 ─────────────────────────────────────────────────────
echo "→ [2/9] Installing Node.js 20..."
if ! command -v node &>/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
echo "   Node: $(node -v) | npm: $(npm -v)"

# ── 3. Install PM2 & Nginx ────────────────────────────────────────────────────
echo "→ [3/9] Installing PM2 and Nginx..."
npm install -g pm2 --quiet
apt-get install -y nginx git
systemctl enable nginx
systemctl start nginx

# ── 4. Clone or update repo ───────────────────────────────────────────────────
echo "→ [4/9] Cloning repository..."
if [ -d "$APP_DIR/.git" ]; then
  echo "   Repo already exists — pulling latest..."
  cd "$APP_DIR"
  git pull origin main
else
  mkdir -p /var/www
  git clone "$REPO_URL" "$APP_DIR"
fi
chown -R ubuntu:ubuntu "$APP_DIR"

# ── 5. Check .env exists ──────────────────────────────────────────────────────
echo "→ [5/9] Checking .env..."
if [ ! -f "$APP_DIR/backend/.env" ]; then
  echo ""
  echo "  ⚠ ERROR: $APP_DIR/backend/.env not found!"
  echo ""
  echo "  Please create it before running this script:"
  echo "    sudo nano $APP_DIR/backend/.env"
  echo ""
  echo "  Copy values from: backend/.env.production.example"
  echo "  (See DEPLOYMENT.md for all required variables)"
  echo ""
  exit 1
fi
echo "   .env found ✓"
chmod 600 "$APP_DIR/backend/.env"
chown ubuntu:ubuntu "$APP_DIR/backend/.env"

# ── 6. Install dependencies & Prisma ─────────────────────────────────────────
echo "→ [6/9] Installing dependencies..."
cd "$APP_DIR/backend"
sudo -u ubuntu npm ci --omit=dev

echo "   Generating Prisma client..."
sudo -u ubuntu npx prisma generate --schema=database/prisma/schema.prisma

echo "   Running DB migrations..."
sudo -u ubuntu npx prisma migrate deploy --schema=database/prisma/schema.prisma || \
  echo "   ⚠ Migration skipped (may already be up to date)"

# ── 7. Create logs dir & start PM2 ───────────────────────────────────────────
echo "→ [7/9] Starting backend with PM2..."
mkdir -p "$APP_DIR/backend/logs"
chown -R ubuntu:ubuntu "$APP_DIR/backend/logs"

cd "$APP_DIR/backend"
sudo -u ubuntu pm2 delete adyapan-crm-backend 2>/dev/null || true
sudo -u ubuntu pm2 start ecosystem.config.js
sudo -u ubuntu pm2 save

# Enable PM2 auto-start on reboot
env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu | tail -1 | bash || true

# ── 8. Configure Nginx ────────────────────────────────────────────────────────
echo "→ [8/9] Configuring Nginx..."
cat > "$NGINX_CONF" << NGINXEOF
limit_req_zone \$binary_remote_addr zone=api:10m rate=30r/m;
limit_req_zone \$binary_remote_addr zone=general:10m rate=100r/m;

server {
    listen 80;
    server_name $EC2_IP ec2-13-234-213-148.ap-south-1.compute.amazonaws.com;

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
    gzip_min_length 1000;

    client_max_body_size 15M;

    # Health check (direct — no rate limit)
    location = /health {
        proxy_pass http://127.0.0.1:4000/health;
        access_log off;
    }

    # Cashfree webhook — no rate limit (Cashfree controls retries)
    location = /api/cashfree/webhook {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 30s;
    }

    # Backend API
    location /api/ {
        limit_req zone=api burst=15 nodelay;
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }
}
NGINXEOF

ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/adyapan-backend
rm -f /etc/nginx/sites-enabled/default

nginx -t && systemctl reload nginx

# ── 9. Firewall ───────────────────────────────────────────────────────────────
echo "→ [9/9] Configuring UFW firewall..."
ufw allow 22   2>/dev/null || true
ufw allow 80   2>/dev/null || true
ufw allow 443  2>/dev/null || true
ufw deny 3000  2>/dev/null || true
ufw deny 4000  2>/dev/null || true
ufw --force enable 2>/dev/null || true

# ── Final health check ────────────────────────────────────────────────────────
echo ""
echo "→ Waiting 5s for PM2 to stabilize..."
sleep 5

echo "→ Health check..."
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:4000/health)
if [ "$HTTP_STATUS" = "200" ]; then
  echo ""
  echo "╔══════════════════════════════════════════════╗"
  echo "║   ✅ DEPLOY SUCCESSFUL!                      ║"
  echo "╚══════════════════════════════════════════════╝"
  echo ""
  echo "  Backend health: http://$EC2_IP/health"
  echo "  DB check:       http://$EC2_IP/api/health/db"
  echo "  PM2 status:     sudo -u ubuntu pm2 status"
  echo "  PM2 logs:       sudo -u ubuntu pm2 logs"
  echo ""
else
  echo ""
  echo "╔══════════════════════════════════════════════╗"
  echo "║   ⚠ Health check returned HTTP $HTTP_STATUS  ║"
  echo "╚══════════════════════════════════════════════╝"
  echo ""
  echo "  Check logs: sudo -u ubuntu pm2 logs --lines 50"
  echo ""
  exit 1
fi
