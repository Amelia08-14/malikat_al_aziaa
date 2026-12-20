# Malikat Al Azya — V2 e-commerce

Plan validé : [PLAN-V2-malikat.md](PLAN-V2-malikat.md). Branche de travail : `v2-ecommerce`
(`master` = site actuel en ligne, ne pas y toucher avant le lancement).

```
frontend/   Next.js 16 + Tailwind 4 + next-intl — boutique AR/EN (/ar, /en), back-office (/admin), page de liens (/links)
backend/    Express 5 + Prisma 7 + MySQL — API (/api), photos (/uploads)
deploy/     PM2, Nginx et script de déploiement de la preview
```

## Ce qui est en place

**Boutique** (`/ar`, `/en`) : accueil, catalogue avec filtres (catégorie, taille, prix, stock,
« متوفر بمقاسي »), fiche produit avec popup « اعرفي مقاسج » (taille conseillée + tableau des
mesures + ajout direct au panier), panier en tiroir, paiement (invitée ou compte, émirat +
quartier, +971, code promo, TVA 5 % incluse), confirmation, suivi de commande, compte cliente
(inscription, connexion, mot de passe oublié, commandes, mesures), pages d'info, bouton WhatsApp.

**Back-office** (`/admin`, en anglais) : tableau de bord, commandes (statuts, suivi, note,
remboursement en un clic), produits (photos glisser-déposer → WebP, stock et mesures par taille),
tableaux de tailles (avec testeur), clientes, codes promo, zones de livraison, paramètres.

**Paiement** : Stripe Checkout (Apple Pay / Google Pay / carte) dès que `STRIPE_SECRET_KEY`
est renseignée ; sinon une page de **paiement simulé** permet de tester tout le parcours.

## Développement local

Prérequis : Node ≥ 20.19, MySQL 8 (sur ce Mac : Homebrew, port **3307**).

```bash
# API
cd backend && npm install
cp .env.example .env               # remplir DATABASE_URL, SESSION_SECRET, ADMIN_EMAIL/PASSWORD…
npx prisma migrate deploy && npm run db:seed
npm run db:demo                    # optionnel : prix, stock et livraison d'exemple
npm run dev                        # http://localhost:4000/api/health

# Front
cd frontend && npm install
cp .env.example .env.local         # REVALIDATE_SECRET = celui de backend/.env
npm run dev                        # http://localhost:3000  (admin : /admin)
```

Utile (dans `backend/`) :
- `npm run check:sizes` — vérifie que les tableaux de tailles donnent les mêmes résultats que
  l'ancien `sizeData.ts` (conservé dans `backend/scripts/legacy/`).
- `npx prisma migrate dev --name <nom>` — après une modification du schéma.
- `npx prisma studio` — voir / modifier la base.

## Preview

Mise en place unique et déploiement : [deploy/README.md](deploy/README.md).

## À brancher plus tard

- **E-mails** (confirmation de commande, mot de passe oublié) : en attendant le service d'envoi
  (Brevo / Resend), le lien de réinitialisation est écrit dans les logs de l'API.
- **Stripe** : voir la fin de [deploy/README.md](deploy/README.md).
