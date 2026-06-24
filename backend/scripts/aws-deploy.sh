#!/bin/bash
# ══════════════════════════════════════════════════════════════════════════════
# AWS EC2 Deploy Script — Run this to deploy/update the backend
# Run from your LOCAL machine (Git pulls on the server)
# Or run directly on the EC2 instance from /var/www/adyapan-backend
# ══════════════════════════════════════════════════════════════════════════════

set -e

APP_DIR="/var/www/adyapan-backend"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Adyapan CRM — Deploying Backend"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

cd $APP_DIR

# Pull latest code
echo "→ Pulling latest code..."
git pull origin main

# Install production dependencies only
echo "→ Installing dependencies..."
npm ci --omit=dev

# Generate Prisma client
echo "→ Generating Prisma client..."
npx prisma generate --schema=database/prisma/schema.prisma

# Run any pending migrations (apply to Supabase DB)
echo "→ Running database migrations..."
npx prisma migrate deploy --schema=database/prisma/schema.prisma

# Create logs dir if missing
mkdir -p logs

# Restart/start with PM2
echo "→ Restarting server..."
pm2 describe adyapan-crm-backend > /dev/null 2>&1 \
  && pm2 restart adyapan-crm-backend \
  || pm2 start ecosystem.config.js

# Save PM2 process list
pm2 save

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Deployment complete!"
echo "  Check status: pm2 status"
echo "  View logs:    pm2 logs adyapan-crm-backend"
echo "  Health check: curl http://localhost:4000/health"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
