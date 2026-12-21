# Mettre en place Stripe

Le code est prêt. Il manque un compte Stripe **au nom de l'entreprise de la cliente**
et ses clés. Tant qu'il n'y a pas de clé, le site utilise un paiement simulé.

## 1. Ce que la cliente doit réunir

Le compte doit être créé par elle : c'est elle qui signe avec Stripe et qui reçoit l'argent.

| Document | Détail |
|---|---|
| Licence commerciale émiratie | Valide, non expirée, émise aux Émirats (la licence DED eTrader est acceptée). **Sans licence, pas de compte Stripe.** |
| Passeport | Pour le propriétaire et chaque manager cité sur la licence |
| Emirates ID | Pour les nationaux et les résidents |
| Compte bancaire émirati (IBAN) | Relevé ou lettre de la banque de moins de 6 mois, avec le nom du titulaire et le numéro de compte. La banque doit être prise en charge par Stripe. |
| Memorandum of Association | Seulement pour une LLC : nom de l'entreprise, propriétaires et répartition des parts |
| E-mail et téléphone professionnels | Pour le compte et pour le service client |

Nom sur le compte bancaire :
- établissement individuel ou free zone : nom du propriétaire ;
- LLC à plusieurs associés : nom de l'entreprise ;
- LLC à associé unique : l'un ou l'autre.

## 2. Ce que Stripe regarde sur le site

- [ ] Descriptions et photos réelles des produits (pas les données de démo)
- [x] Prix affichés en AED
- [ ] E-mail de contact, en plus de WhatsApp (admin → Settings, vide aujourd'hui)
- [ ] Textes livraison, retours, conditions et confidentialité **validés par la cliente**
- [ ] Adresse de l'entreprise, recommandée
- [ ] Site public : la version `/test` a un mot de passe, Stripe ne peut pas la consulter

Activité à déclarer : vente en ligne de vêtements (gaines / shapewear). Rester précis :
les produits « à caractère sexuel » sont restreints chez Stripe, ce qui n'est pas le cas ici.

## 3. Frais (à revérifier sur stripe.com/ae/pricing)

- Carte émise aux Émirats : 2,9 % + 1 AED par paiement
- Carte étrangère : 1 % de plus
- Litige : 60 AED
- Montant minimum d'un paiement : 2 AED

Exemple : commande de 250 AED avec une carte locale → 8,25 AED de frais.
Moyens de paiement : Visa, Mastercard, Apple Pay, Google Pay, Link.

## 4. Essayer en mode test (possible avant la validation du compte)

1. La cliente crée le compte sur https://dashboard.stripe.com/register, pays
   **United Arab Emirates**, puis invite le développeur dans *Settings → Team* (rôle *Developer*).
2. En mode test, copier la clé secrète `sk_test_…` (*Developers → API keys*).
   Ne l'envoyer ni par WhatsApp, ni par e-mail, ni sur GitHub.
3. Depuis le Mac :

   ```bash
   ssh -t root@72.62.171.173 "cd /var/www/malikat-v2/backend && npm run stripe:setup && pm2 restart malikat-v2-api"
   ```

   Coller la clé (rien ne s'affiche) puis Entrée. Le script vérifie la clé, crée le
   webhook chez Stripe et enregistre le tout dans `backend/.env`.
4. Passer des commandes sur `/test` avec les cartes de test (date future, CVC au choix) :

   | Carte | Résultat attendu |
   |---|---|
   | 4242 4242 4242 4242 | Paiement accepté |
   | 4000 0025 0000 3155 | Vérification 3D Secure |
   | 4000 0000 0000 9995 | Refusé, fonds insuffisants |

5. Contrôler :
   - [ ] la commande passe à *Paid* dans l'admin et le stock baisse
   - [ ] le bouton *Refund* rembourse, et le remboursement apparaît dans Stripe
   - [ ] un remboursement fait dans Stripe met la commande à jour dans l'admin
   - [ ] la page de paiement s'affiche en arabe depuis la boutique arabe
   - [ ] *Developers → Webhooks* : événements reçus sans erreur

Revenir au paiement simulé :

```bash
ssh root@72.62.171.173 "cd /var/www/malikat-v2/backend && npm run stripe:setup -- --off && pm2 restart malikat-v2-api"
```

## 5. Passer en réel (le jour du lancement)

1. Compte Stripe activé, plus aucune demande en attente dans le tableau de bord.
2. Site servi à la racine du domaine, `PUBLIC_URL="https://malikatalazya.com"`.
3. Relancer `stripe:setup` avec la clé `sk_live_…`. Le script refuse une clé réelle
   tant que l'adresse finit par `/test`.
4. Dans Stripe, régler le nom affiché sur le relevé bancaire des clientes
   (un nom discret et reconnaissable), le logo et les couleurs, et activer
   l'e-mail de reçu automatique (*Settings → Customer emails*).
5. Faire une vraie commande d'un petit montant, puis la rembourser depuis l'admin.

## Comment ça marche

- La cliente paie sur la page sécurisée de Stripe : aucune carte ne passe par notre serveur.
- Le lien de paiement est valable environ 30 minutes.
- La commande passe à *Paid* quand Stripe confirme (webhook). S'il tarde, la page de
  confirmation interroge Stripe directement.
- Une commande payée se rembourse, elle ne s'annule pas. Le bouton *Refund* rembourse tout ;
  un remboursement partiel se fait dans Stripe et ne change ni la commande ni le stock.
- `npm run check:stripe` rejoue tout ce parcours avec un faux Stripe, sur une base jetable.

Sources Stripe : [entreprises aux Émirats](https://support.stripe.com/questions/uae-business-verification-requirements),
[moyens de paiement](https://support.stripe.com/questions/which-payments-methods-and-products-are-available-in-the-uae),
[tarifs](https://stripe.com/ae/payments/pricing),
[contenu du site](https://docs.stripe.com/get-started/checklist/website).
