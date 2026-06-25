#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════
# Uploads the backend .env file to EC2 securely via SCP
# Run from your local machine (not on EC2):
#
#   chmod +x upload-env.sh
#   ./upload-env.sh path/to/your-key.pem
#
# ═══════════════════════════════════════════════════════════════════════════

EC2_USER="ubuntu"
EC2_HOST="13.234.213.148"
PEM_KEY="${1:-your-key.pem}"
LOCAL_ENV="$(dirname "$0")/../backend/.env"
REMOTE_DIR="/var/www/adyapan-backend/backend"

if [ ! -f "$PEM_KEY" ]; then
  echo "Error: PEM key not found at: $PEM_KEY"
  echo "Usage: ./upload-env.sh path/to/your-key.pem"
  exit 1
fi

if [ ! -f "$LOCAL_ENV" ]; then
  echo "Error: backend/.env not found at: $LOCAL_ENV"
  exit 1
fi

echo "→ Creating remote directory..."
ssh -i "$PEM_KEY" -o StrictHostKeyChecking=no "$EC2_USER@$EC2_HOST" \
  "sudo mkdir -p $REMOTE_DIR && sudo chown ubuntu:ubuntu $REMOTE_DIR"

echo "→ Uploading .env to EC2..."
scp -i "$PEM_KEY" -o StrictHostKeyChecking=no \
  "$LOCAL_ENV" "$EC2_USER@$EC2_HOST:$REMOTE_DIR/.env"

echo "→ Securing .env permissions..."
ssh -i "$PEM_KEY" -o StrictHostKeyChecking=no "$EC2_USER@$EC2_HOST" \
  "chmod 600 $REMOTE_DIR/.env"

echo "✅ .env uploaded to $EC2_HOST:$REMOTE_DIR/.env"
