#!/bin/bash
# ─── Déploiement de la V2 en version de test : https://<domaine>/test ────────
# Ne touche ni à /var/www/malikat-al-aziaa ni à l'app PM2 « malikat ».
# Prérequis : la mise en place unique de deploy/README.md est faite.
# Usage (depuis la racine du dépôt) :  ./deploy/deploy-v2.sh
set -euo pipefail

VPS="root@72.62.171.173"
REMOTE="/var/www/malikat-v2"
DOMAIN="${DOMAIN:-malikatalazya.com}"   # à confirmer : domaine servi par Nginx sur le VPS
BASE_PATH="/test"                         # sous-dossier de la version de test
SITE_URL="https://$DOMAIN$BASE_PATH"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "📦  Build du front (Next.js standalone)..."
cd "$ROOT/frontend"
npm ci
NEXT_PUBLIC_BASE_PATH="$BASE_PATH" NEXT_PUBLIC_SITE_URL="$SITE_URL" npm run build

echo "🚀  Envoi du front..."
rsync -az --delete .next/standalone/ "$VPS:$REMOTE/frontend/"
rsync -az --delete .next/static/     "$VPS:$REMOTE/frontend/.next/static/"
rsync -az --delete public/           "$VPS:$REMOTE/frontend/public/"

echo "🚀  Envoi de l'API (sources ; installée et compilée sur le VPS)..."
cd "$ROOT/backend"
rsync -az --delete \
  --exclude node_modules --exclude dist --exclude src/generated \
  --exclude .env --exclude uploads \
  ./ "$VPS:$REMOTE/backend/"

rsync -az "$ROOT/deploy/ecosystem.v2.config.cjs" "$VPS:$REMOTE/"

echo "🔄  Installation, migrations et redémarrage sur le VPS..."
ssh "$VPS" "set -e
  cd $REMOTE/backend
  npm ci
  npm run build
  npx prisma migrate deploy
  cd $REMOTE
  pm2 startOrRestart ecosystem.v2.config.cjs --update-env
  pm2 save"

echo "✅  Version de test à jour → $SITE_URL"
