#!/bin/bash
# ══════════════════════════════════════════════════════════════════════════════
# AWS EC2 Setup Script — Adyapan CRM Backend
# Run this once on a fresh Ubuntu 22.04 / Amazon Linux 2 EC2 instance
# Usage: chmod +x aws-setup.sh && sudo ./aws-setup.sh
# ══════════════════════════════════════════════════════════════════════════════

set -e  # Exit on any error

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Adyapan CRM Backend — AWS EC2 Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── 1. System update ──────────────────────────────────────────────────────────
echo "→ Updating system packages..."
apt-get update -y && apt-get upgrade -y

# ── 2. Install Node.js 20 ─────────────────────────────────────────────────────
echo "→ Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# ── 3. Install PM2 globally ───────────────────────────────────────────────────
echo "→ Installing PM2..."
npm install -g pm2

# ── 4. Install Nginx ──────────────────────────────────────────────────────────
echo "→ Installing Nginx..."
apt-get install -y nginx

# ── 5. Install Certbot for HTTPS (Let's Encrypt) ─────────────────────────────
echo "→ Installing Certbot..."
apt-get install -y certbot python3-certbot-nginx

# ── 6. Create app directory ───────────────────────────────────────────────────
echo "→ Creating app directory..."
mkdir -p /var/www/adyapan-backend
mkdir -p /var/www/adyapan-backend/logs

# ── 7. Nginx config ───────────────────────────────────────────────────────────
echo "→ Writing Nginx config..."
cat > /etc/nginx/sites-available/adyapan-backend << 'NGINX_CONF'
server {
    listen 80;
    server_name your-backend-domain.com;  # ← Replace with your domain

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 120s;
        proxy_connect_timeout 30s;
        client_max_body_size 20M;
    }
}
NGINX_CONF

# Enable site
ln -sf /etc/nginx/sites-available/adyapan-backend /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Setup Complete!"
echo ""
echo "  Next steps:"
echo "  1. Upload backend files to /var/www/adyapan-backend/"
echo "  2. Create .env file with production values"
echo "  3. Run: cd /var/www/adyapan-backend && npm ci --omit=dev"
echo "  4. Run: npx prisma generate --schema=database/prisma/schema.prisma"
echo "  5. Run: pm2 start ecosystem.config.js"
echo "  6. Run: pm2 save && pm2 startup"
echo "  7. Edit /etc/nginx/sites-available/adyapan-backend (set your domain)"
echo "  8. Run: certbot --nginx -d your-backend-domain.com"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
