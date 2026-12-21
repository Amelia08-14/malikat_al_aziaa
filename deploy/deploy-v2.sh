#!/bin/bash
# ─── Déploiement de la V2 en version de test : https://<domaine>/test ────────
# Ne touche ni à /var/www/malikat_al_aziaa ni à l'app PM2 « malikat ».
# Prérequis : la mise en place unique de deploy/README.md est faite.
# Usage (depuis la racine du dépôt) :  ./deploy/deploy-v2.sh
set -euo pipefail

VPS="root@72.62.171.173"
REMOTE="/var/www/malikat-v2"
DOMAIN="${DOMAIN:-malikatalazya.com}"   
BASE_PATH="/test"                         # sous-dossier de la version de test
SITE_URL="https://$DOMAIN$BASE_PATH"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "🚀  Envoi des sources (tout est compilé sur le VPS : sharp dépend du système)..."
rsync -az --delete \
  --exclude node_modules --exclude .next --exclude '.env*' \
  "$ROOT/frontend/" "$VPS:$REMOTE/frontend-src/"
rsync -az --delete \
  --exclude node_modules --exclude dist --exclude src/generated \
  --exclude .env --exclude uploads \
  "$ROOT/backend/" "$VPS:$REMOTE/backend/"
rsync -az "$ROOT/deploy/ecosystem.v2.config.cjs" "$VPS:$REMOTE/"

echo "📥  Installation des dépendances (API et front en parallèle)..."
ssh "$VPS" "set -e
  (cd $REMOTE/backend && npm ci --no-audit --no-fund) & api=\$!
  (cd $REMOTE/frontend-src && npm ci --no-audit --no-fund) & front=\$!
  wait \$api
  wait \$front"

echo "🔄  API : compilation, migrations, redémarrage..."
ssh "$VPS" "set -e
  cd $REMOTE/backend
  npm run build
  npx prisma migrate deploy
  cd $REMOTE
  pm2 startOrRestart ecosystem.v2.config.cjs --only malikat-v2-api --update-env"

echo "📦  Front : compilation sur le VPS, puis redémarrage..."
ssh "$VPS" "set -e
  cd $REMOTE/frontend-src
  API_URL=http://127.0.0.1:4100 NEXT_PUBLIC_BASE_PATH=$BASE_PATH NEXT_PUBLIC_SITE_URL=$SITE_URL npm run build
  rsync -a --delete .next/standalone/ $REMOTE/frontend/
  rsync -a --delete .next/static/ $REMOTE/frontend/.next/static/
  rsync -a --delete public/ $REMOTE/frontend/public/
  cd $REMOTE
  pm2 startOrRestart ecosystem.v2.config.cjs --only malikat-v2-front --update-env
  pm2 save"

echo "✅  Version de test à jour → $SITE_URL"
