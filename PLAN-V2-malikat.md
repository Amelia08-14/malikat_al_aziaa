# Plan d'action — Malikat Al Azya V2 (e-commerce)

Basé sur le devis DEV-MAA-2026-09-01 (44 jours, socle + options). Rien n'est encore développé.

Point de départ : le site actuel (branche `master`) comprend la page d'accueil en lien bio et `/fitting-room`. La logique Excel des tailles est dans `src/data/sizeData.ts`, avec 13 références de مشد. Le déploiement se fait sur le VPS en PM2 (`malikat`, port 3000).

---

## 1. Tester la V2 sans toucher au site actuel

Le site en ligne reste exactement tel qu'il est jusqu'au lancement.

| Élément | Site actuel (inchangé) | V2 (test) |
|---|---|---|
| Branche Git | `master` | `v2-ecommerce` |
| Dossier VPS | `/var/www/malikat-al-aziaa` | `/var/www/malikat-v2` |
| App PM2 | `malikat` | `malikat-v2-front` + `malikat-v2-api` |
| URL | domaine principal | `preview.malikatalazya.com` (sous-domaine) |
| Base de données | aucune | MySQL `malikat_v2` |
| Paiement | — | Stripe en mode test |

- **Accès protégé :** un mot de passe Nginx (basic auth) et l'en-tête `noindex`. Google ne la voit pas, mais nous pouvons la tester, la cliente et moi.
- **Pas de double saisie :** la base de la preview deviendra la base de production. Les produits saisis pendant les tests sont conservés au lancement. On efface seulement les commandes de test.
- **Au lancement :** on fusionne `v2-ecommerce` dans `master` et on fait pointer Nginx du domaine principal vers la V2. La page actuelle de liens devient `/links` (pour la bio Instagram/TikTok), et `/fitting-room` redirige vers la boutique.
- **À vérifier sur le VPS avant tout :** `pm2 list`, `ss -tlnp` et les sites Nginx actifs, pour choisir des ports libres. Il faut aussi confirmer si le domaine est déjà relié en Nginx avec HTTPS (le script de déploiement actuel affiche `IP:3000`).

## 2. Architecture technique

Monorepo :

```
frontend/   Next.js 16 (App Router) + Tailwind 4 + TypeScript strict
backend/    Express 5 + Prisma 7 + MySQL
.gitignore  à la racine du dépôt
```

- **Bilingue dès le départ** avec `next-intl` (`/ar` par défaut, `/en`). En base, chaque texte a un champ `nameAr` et un champ `nameEn`. Le back-office reste en une seule langue.
- **Photos :** envoyées sur le VPS (`/uploads`), converties en WebP en plusieurs tailles (avec `sharp`), puis servies par Nginx.
- **Rendu des pages :** le catalogue et les fiches produit sont générés à l'avance et rafraîchis automatiquement après chaque modification dans l'admin (ISR). Le panier, le paiement et le compte sont calculés à la demande.
- **Logique des tailles :** elle quitte `sizeData.ts` pour la base de données. On crée des « tableaux de tailles » réutilisables (hauteurs de transition et règles d'ajustement poids), modifiables depuis l'admin. On les pré-remplit avec les 6 groupes existants (MAIN, 752, 787, 811, 670, 1010) : la logique Excel actuelle n'est pas perdue.

**Principales tables :** `Product`, `ProductImage`, `Category`, `SizeChart` (règles de calcul), `ProductVariant` (taille, stock, SKU), `Order`, `OrderItem`, `Payment` (identifiants Stripe), `Customer`, `Address`, `FitProfile` (taille et poids mémorisés), `PromoCode`, `ShippingZone` (les 7 émirats), `AdminUser`

## 3. Direction design : « Soft luxe » adapté à Dubaï

On garde la charte (rose `#c7456c`, rose clair `#f9a8c9`, police Somar, logos) mais en plus mûr et plus premium. Pas de fond rose plein partout.

- **Palette :** fond ivoire rosé (`#FBF6F3`), texte prune très foncé (au lieu du noir), rose `#c7456c` pour l'accent et les boutons d'action, `#f9a8c9` en touches légères (badges, survols, fonds de section).
- **Typographie :** Somar pour les titres (marque), Cairo pour le texte arabe, une sans-serif propre pour la version anglaise.
- **Pensé pour le mobile d'abord** (trafic Instagram, TikTok, Snapchat) :
  - barre « ajouter au panier » collée en bas de la fiche produit ;
  - panier en tiroir latéral ;
  - filtres en panneau qui monte du bas de l'écran ;
  - grosses zones tactiles.
- **Spécificités Dubaï / Golfe :**
  - prix en AED, TVA 5 % incluse ;
  - Apple Pay / Google Pay via Stripe ;
  - téléphone au format +971 ;
  - adresse « émirat + quartier » (pas de code postal aux Émirats) ;
  - textes en dialecte du Golfe (« مقاسج », « ثقتج تبدأ من هنا ») ;
  - mention d'un emballage discret (important pour des مشد) ;
  - bouton WhatsApp toujours accessible.
- **Validation avant le code :** maquettes des écrans clés (accueil, catalogue, fiche produit + popup, paiement), à valider par la cliente.

## 4. La chambre d'essayage en popup sur chaque produit

Sur chaque fiche produit, un bouton bien visible **« اعرفي مقاسج »** ouvre la popup. Sur mobile, c'est un panneau qui monte du bas de l'écran.

1. La cliente saisit sa taille et son poids. Les champs sont déjà remplis si elle les a donnés avant.
2. Le résultat s'affiche : « مقاسج المقترح: **M** » avec le tableau des mesures du produit.
3. Bouton **« أضيفي للسلة بمقاس M »** : la taille est déjà sélectionnée et le produit part directement au panier.

**Mémorisation :** la taille et le poids sont gardés (dans le navigateur, puis dans le compte client). Ensuite, chaque carte produit du catalogue affiche son badge « مقاسج: M », et un filtre « متوفر بمقاسي » montre seulement ce qui est en stock dans sa taille.

**Mannequin 3D (Three.js) :** à retirer de la popup, parce qu'il est lourd sur mobile. On peut le garder en option « voir sur mannequin », chargé seulement si la cliente clique. **À décider.**

## 5. Pages

**Boutique :** accueil, catalogue avec filtres (catégorie, taille, prix, disponibilité), fiche produit, panier, paiement (en invitée ou avec compte), confirmation, suivi de commande (numéro + téléphone), compte client (inscription, connexion, mot de passe oublié, historique), guide des tailles, livraison & retours, contact, CGV et confidentialité, `/links`.

**Back-office :**
- tableau de bord statistiques (chiffre d'affaires, meilleures ventes, commandes) ;
- produits : photos par glisser-déposer, prix, description AR/EN, stock par taille ;
- tableaux de tailles ;
- commandes, avec les statuts : nouvelle → payée → en préparation → expédiée → livrée / annulée / remboursée (remboursement Stripe en un clic) ;
- clients ;
- codes promo ;
- zones de livraison ;
- paramètres.

## 6. Planning (aligné sur le devis et les paiements 40 / 30 / 30)

| Sem. | Phase | Lignes du devis | Livrable sur la preview |
|---|---|---|---|
| 0–1 | Mise en place : branche, monorepo, preview protégée, base de données. Maquettes du design | 1 | URL de preview en ligne, maquettes validées |
| 2–4 | Back-office : produits, tailles, stock, commandes, promos, zones, stats | 2, 8, 9, 10 | La cliente peut saisir ses articles dès leur arrivée → paiement de 30 % |
| 4–7 | Boutique, popup d'essayage, panier, paiement Stripe, comptes, AR/EN | 3, 7, 11, 12 | Parcours d'achat complet en mode test |
| 7–8 | Finitions RTL et responsive, tests, recette avec la cliente | 4, 5 | Version candidate |
| 9–10 | Mise en production, HTTPS, guide du back-office | 6 | Lancement → paiement de 30 % |

Livrer le back-office en premier permet de saisir les articles pendant que la boutique se construit.

## 7. À valider avec la cliente avant de démarrer

1. **Compte Stripe** à ouvrir maintenant avec sa licence commerciale UAE. La vérification d'identité prend plusieurs jours, voire semaines.
2. **TVA :** a-t-elle un numéro fiscal (TRN) ? Faut-il l'afficher sur les factures ?
3. **Paiement à la livraison (COD) :** très courant aux Émirats, mais pas prévu au devis. Le veut-elle ?
4. **Variantes :** seulement des tailles, ou aussi des couleurs ? Le devis prévoit le stock par taille uniquement.
5. **Catégories :** seulement des مشد, ou d'autres familles à venir ?
6. **Tarifs de livraison** par émirat, délais, politique d'échange et de retour.
7. **E-mails transactionnels** (confirmation de commande, mot de passe oublié) : il faut un service d'envoi (Brevo ou Resend, offre gratuite suffisante).
8. **DNS :** qui gère le domaine ? Il faut créer le sous-domaine `preview`.

---

## Pour reprendre sur un autre PC

1. `git clone https://github.com/Amelia08-14/malikat_al_aziaa.git` (ou `git pull`).
2. Copier ce fichier à la racine du projet.
3. Dire à Claude : « Lis PLAN-V2-malikat.md, c'est le plan validé, on démarre la phase 0. »
