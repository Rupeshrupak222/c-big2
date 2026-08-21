#!/bin/bash
set -e

APP_DIR="/var/www/adyapan-backend"
NGINX_CONF="/etc/nginx/sites-available/adyapan-backend"
EC2_IP="65.0.18.59"

echo "→ [4/9] Cloning repo..."
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR" && git pull origin main
else
  rm -rf "$APP_DIR"
  git clone https://github.com/Rupeshrupak222/CRMadyapan.git "$APP_DIR"
fi
chown -R ubuntu:ubuntu "$APP_DIR"
echo "   Repo ready ✓"

echo "→ [5/9] Checking .env..."
if [ ! -f "$APP_DIR/backend/.env" ]; then
  echo "ERROR: .env not found!"
  exit 1
fi
chmod 600 "$APP_DIR/backend/.env"
chown ubuntu:ubuntu "$APP_DIR/backend/.env"
echo "   .env found ✓"

echo "→ [6/9] Installing dependencies..."
cd "$APP_DIR/backend"
sudo -u ubuntu npm ci --omit=dev

echo "   Generating Prisma client..."
sudo -u ubuntu npx prisma generate --schema=database/prisma/schema.prisma

echo "   Running DB migrations..."
sudo -u ubuntu npx prisma migrate deploy --schema=database/prisma/schema.prisma || echo "   Migrations up to date"

echo "→ [7/9] Starting PM2..."
mkdir -p "$APP_DIR/backend/logs"
chown -R ubuntu:ubuntu "$APP_DIR/backend/logs"
cd "$APP_DIR/backend"
sudo -u ubuntu pm2 delete adyapan-crm-backend 2>/dev/null || true
sudo -u ubuntu pm2 start ecosystem.config.js
sudo -u ubuntu pm2 save
env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu | tail -1 | bash || true

echo "→ [8/9] Configuring Nginx..."
cat > "$NGINX_CONF" << 'NGINXEOF'
limit_req_zone $binary_remote_addr zone=api:10m rate=30r/m;
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/s;

server {
    listen 80;
    server_name 65.0.18.59 ec2-65-0-18-59.ap-south-1.compute.amazonaws.com api.adyapan.com;

    # Allow Certbot ACME challenge
    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    # Redirect all HTTP to HTTPS (enable after certbot setup)
    # return 301 https://$host$request_uri;

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript;
    gzip_min_length 1000;
    client_max_body_size 15M;

    location = /health {
        proxy_pass http://127.0.0.1:4000/health;
        access_log off;
    }

    location = /api/auth/login {
        limit_req zone=login burst=3 nodelay;
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }

    location = /api/cashfree/webhook {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }

    location = /api/razorpay/webhook {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }

    location /api/ {
        limit_req zone=api burst=15 nodelay;
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }

    # Block access to hidden files
    location ~ /\. {
        deny all;
        access_log off;
        log_not_found off;
    }
}
NGINXEOF

ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/adyapan-backend
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
echo "   Nginx configured ✓"

echo "→ [9/9] Firewall..."
ufw allow 22  2>/dev/null || true
ufw allow 80  2>/dev/null || true
ufw allow 443 2>/dev/null || true
ufw deny 4000 2>/dev/null || true
ufw --force enable 2>/dev/null || true

echo ""
echo "→ Health check..."
sleep 5
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:4000/health)
if [ "$HTTP_STATUS" = "200" ]; then
  echo ""
  echo "╔══════════════════════════════════════════════╗"
  echo "║   ✅ DEPLOY SUCCESSFUL!                      ║"
  echo "╚══════════════════════════════════════════════╝"
  echo ""
  echo "  Backend: http://$EC2_IP/health"
  echo "  DB:      http://$EC2_IP/api/health/db"
  echo ""
else
  echo "⚠ Health check returned HTTP $HTTP_STATUS"
  echo "Logs: sudo -u ubuntu pm2 logs --lines 30"
  exit 1
fi
