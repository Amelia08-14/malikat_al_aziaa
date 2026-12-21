# Version de test V2 — `https://<domaine>/test`

La V2 tourne **à côté** du site actuel, dans le sous-dossier `/test` du même domaine.
Tout le reste du domaine continue d'être servi exactement comme aujourd'hui.

| | Site actuel | Version de test V2 |
|---|---|---|
| Dossier | `/var/www/malikat_al_aziaa` | `/var/www/malikat-v2` |
| PM2 | `malikat` (port 3000) | `malikat-v2-front` (3100) + `malikat-v2-api` (4100) |
| URL | domaine principal | `https://<domaine>/test` (mot de passe + noindex) |

## 0. Vérifications (rien n'est modifié)

```bash
pm2 list
ss -tlnp            # 3100 et 4100 doivent être libres, sinon changer les ports
node -v             # Prisma 7 exige Node ≥ 20.19 (ou 22.12+)
nginx -v && ls /etc/nginx/sites-enabled/ && cat /etc/nginx/sites-enabled/*
mariadb --version
```

Le sous-dossier `/test` a besoin que le domaine soit servi par **Nginx** (en HTTPS).
Si le site actuel est encore servi directement sur `IP:3000`, il faut d'abord mettre
Nginx devant lui (bloc `server` du domaine → `proxy_pass http://localhost:3000`) — c'est
une étape à faire avec précaution, puisqu'elle touche le site en ligne.

## 1. Base de données (MariaDB : Debian 13 ne fournit pas MySQL)

```bash
apt-get install -y mariadb-server rsync
mariadb
```
```sql
CREATE DATABASE malikat_v2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'malikat_v2'@'localhost' IDENTIFIED BY '<mot de passe fort>';
GRANT ALL PRIVILEGES ON malikat_v2.* TO 'malikat_v2'@'localhost';
FLUSH PRIVILEGES;
```

## 2. Dossiers et fichiers de configuration

```bash
mkdir -p /var/www/malikat-v2/{frontend,frontend-src,backend,uploads}
openssl rand -hex 32    # → SESSION_SECRET
openssl rand -hex 24    # → REVALIDATE_SECRET (le même dans les deux fichiers)
```

`/var/www/malikat-v2/backend/.env` (modèle complet : `backend/.env.example`) :
```
DATABASE_URL="mysql://malikat_v2:<mot de passe>@localhost:3306/malikat_v2"
PORT=4100
CORS_ORIGINS="https://<domaine>"
SESSION_SECRET="<…>"
PUBLIC_URL="https://<domaine>/test"
FRONTEND_INTERNAL_URL="http://localhost:3100/test"
REVALIDATE_SECRET="<…>"
UPLOADS_DIR="/var/www/malikat-v2/uploads"
UPLOADS_URL="/test/uploads"
STRIPE_SECRET_KEY=""          # vide = paiement simulé ; sk_test_… quand le compte Stripe est prêt
STRIPE_WEBHOOK_SECRET=""
ADMIN_EMAIL="<e-mail de la cliente>"
ADMIN_PASSWORD="<mot de passe provisoire, à changer dans Settings>"
```

`/var/www/malikat-v2/frontend.env` :
```
REVALIDATE_SECRET="<le même que ci-dessus>"
```

## 3. Nginx : ajouter `/test` au domaine principal + mot de passe

```bash
apt-get install -y apache2-utils
htpasswd -c /etc/nginx/.htpasswd-malikat-v2 malikat    # demande le mot de passe
mkdir -p /etc/nginx/snippets
# copier deploy/nginx/malikat-test.locations.conf dans /etc/nginx/snippets/
```

Dans le bloc `server { … }` HTTPS du domaine principal, ajouter une ligne :
```
include /etc/nginx/snippets/malikat-test.locations.conf;
```
puis `nginx -t && systemctl reload nginx`.

Pour revenir en arrière : retirer cette ligne et recharger Nginx.

## 4. Premier déploiement (depuis le Mac)

```bash
DOMAIN=<domaine> ./deploy/deploy-v2.sh
ssh root@72.62.171.173 "cd /var/www/malikat-v2/backend && npm run db:seed"
```

Le seed crée les 8 tableaux de tailles, la catégorie, les 13 produits **en brouillon
à 0 AED** avec leurs photos (détourées, fond transparent), les 7 émirats (livraison 0 AED),
les paramètres (WhatsApp, réseaux) et le compte admin. Il peut être relancé sans rien écraser.

> `npm run db:demo` publie les produits avec des prix, du stock et des frais de
> livraison **d'exemple**. Pratique pour une démo, mais la base de test deviendra la
> base de production : préférer laisser la cliente saisir ses vrais prix dans `/test/admin`.

Contrôles :
- `https://<domaine>/test/api/health` → `{"ok":true,"db":"up",…}`
- `https://<domaine>/test` → boutique en arabe
- `https://<domaine>/test/admin` → connexion avec ADMIN_EMAIL / ADMIN_PASSWORD

## Stripe (quand le compte est validé)

1. Dans Stripe (mode test) : récupérer la clé `sk_test_…`.
2. Webhook → `https://<domaine>/test/api/webhooks/stripe`, événements
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.expired`, `checkout.session.async_payment_failed` → copier `whsec_…`.
3. Mettre les deux dans `backend/.env`, puis `pm2 restart malikat-v2-api --update-env`.
   La page de paiement simulé disparaît automatiquement.

## Au lancement

Reconstruire sans `NEXT_PUBLIC_BASE_PATH`, passer `UPLOADS_URL="/uploads"` et
`PUBLIC_URL="https://<domaine>"`, puis faire pointer la racine du domaine vers la V2.
