# Mise en ligne

Guide pas à pas, de zéro à une application accessible sur Internet et branchée
sur une vraie boutique.

Comptez **une demi-journée** pour arriver à une application en ligne qui traite
les mails d'une boutique de test. L'ouverture au grand public demande en plus
la vérification Google (6 à 10 semaines) et la validation Shopify — voir la
dernière section.

## Ce qu'il faut créer

| Où | Quoi | Coût |
|---|---|---|
| console.anthropic.com (ou platform.deepseek.com) | Une clé API | à l'usage — voir [09-fournisseur-ia.md](09-fournisseur-ia.md) pour le choix |
| partners.shopify.com | Une application publique | gratuit |
| console.cloud.google.com | Identifiants OAuth + topic Pub/Sub | gratuit à ce volume |
| render.com | L'hébergement | quelques dizaines d'euros par mois |

Sur l'hébergement : le projet a besoin de quatre briques — un service web, un
service de fond (les workers), une base PostgreSQL et un Redis. Sur Render, la
somme des offres d'entrée de gamme se situe autour de 30 à 40 $ par mois.
Vérifiez les tarifs en vigueur, ils bougent.

**Sans budget d'hébergement** : voir [14-hebergement-gratuit.md](14-hebergement-gratuit.md).

Render n'a rien d'obligatoire : le `Dockerfile` fonctionne sur n'importe quel
hébergeur qui sait lancer un conteneur (Fly.io, Railway, Scaleway, Clever Cloud,
un VPS avec Docker Compose). Le fichier `render.yaml` fourni est un raccourci,
pas une dépendance.

### Où héberger, et pourquoi ça compte

L'application stocke des mails de clients : des données personnelles au sens du
RGPD. Le lieu de stockage n'est donc pas un détail technique, il détermine ce
que vous devrez écrire dans le contrat de sous-traitance signé avec chaque
marchand.

| Option | Données | Effort |
|---|---|---|
| **Render, région Frankfurt** | Union européenne, éditeur américain | Le plus simple : `render.yaml` fait tout |
| **Scaleway ou Clever Cloud** | France, éditeur français | Un peu plus de configuration, meilleur argument commercial |
| **VPS (OVH, Hetzner, Scaleway)** | France ou Allemagne | Le moins cher, mais base, sauvegardes et mises à jour à votre charge |

`render.yaml` fixe `region: frankfurt` sur les cinq composants. **Sans ce champ,
Render déploie en Oregon** et les mails de vos clients français partent aux
États-Unis. Si vous changez d'avis, changez-le partout : services et base
doivent partager la même région pour se voir sur le réseau privé.

Un hébergeur français (Scaleway, Clever Cloud, OVH) simplifie encore le
discours : « vos données restent en France » se vend mieux auprès d'un marchand
que « elles restent en Europe chez un prestataire américain ». C'est un
argument commercial autant que juridique.

> **Un transfert reste inévitable, quel que soit l'hébergeur.** Le contenu des
> mails part chez Anthropic pour être classé et rédigé. C'est un sous-traitant
> ultérieur situé hors de l'Union : il doit être nommé dans votre contrat de
> sous-traitance, avec les garanties contractuelles associées. Héberger en
> France ne dispense pas de le déclarer — voir [06-rgpd.md](06-rgpd.md).

---

## Étape 1 — Clé du fournisseur d'IA

L'application supporte deux fournisseurs, bascule par une variable
d'environnement : voir [09-fournisseur-ia.md](09-fournisseur-ia.md) pour ce que
ce choix implique (coût, et surtout localisation des données — DeepSeek
traite les mails en Chine, ce qui se documente différemment dans votre contrat
de sous-traitance qu'un traitement chez Anthropic aux États-Unis).

**Anthropic (par défaut) :**

1. Créez un compte sur **console.anthropic.com**.
2. Ajoutez un moyen de paiement, puis créez une clé API.
3. Gardez-la de côté : ce sera `ANTHROPIC_API_KEY`. Laissez `AI_PROVIDER=anthropic`.

**DeepSeek :**

1. Créez un compte sur **platform.deepseek.com**, ajoutez un moyen de
   paiement, créez une clé.
2. Ce sera `DEEPSEEK_API_KEY`. Mettez `AI_PROVIDER=deepseek`.

C'est la seule des intégrations qui se règle en deux minutes.

Cette clé n'est pas figée au déploiement : elle se change aussi depuis la
console d'administration une fois l'application en ligne, avec un bouton qui
vérifie qu'elle fonctionne. Voir [11-console-admin.md](11-console-admin.md).

---

## Étape 2 — Application Shopify

1. Créez un compte sur **partners.shopify.com** (gratuit, distinct d'un compte
   marchand).
2. **Apps → Create app → Create app manually**. Nommez-la, par exemple
   « cSAV Copilot ».
3. Notez le **Client ID** et le **Client secret** : ce seront
   `SHOPIFY_API_KEY` et `SHOPIFY_API_SECRET`.
4. Laissez les URL de redirection de côté pour l'instant : vous ne connaîtrez
   l'adresse de l'application qu'après le déploiement (étape 5).
5. Créez aussi une **boutique de développement** (Stores → Add store →
   Development store). Elle est gratuite, et c'est sur elle que vous testerez.
   Ajoutez-lui deux ou trois produits et passez une commande de test, sinon il
   n'y aura rien à rattacher.

---

## Étape 3 — Google Cloud

L'étape la plus longue. Deux choses à configurer : l'accès OAuth à Gmail, et le
canal de notification qui prévient l'application qu'un mail est arrivé.

### 3a. Projet et API

1. Sur **console.cloud.google.com**, créez un projet.
2. **APIs & Services → Library** : activez **Gmail API** et **Cloud Pub/Sub API**.

### 3b. Écran de consentement OAuth

1. **APIs & Services → OAuth consent screen**, type **External**.
2. Renseignez le nom de l'application, votre email de contact, et les liens vers
   votre politique de confidentialité et vos conditions d'utilisation. Ces deux
   pages doivent exister et être en ligne : Google les vérifie.

   L'application sert un modèle pour les deux, à l'adresse
   `https://votre-app.onrender.com/privacy` et `/terms` (fichiers
   `public/privacy.html` et `public/terms.html`). **Ouvrez-les d'abord** :
   remplacez les champs entre crochets (raison sociale, adresse, contact) et
   retirez le bandeau d'avertissement une fois le contenu validé — Shopify
   demandera les mêmes URL à l'étape de publication.
3. Ajoutez les trois scopes :
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.compose`
   - `https://www.googleapis.com/auth/gmail.send`
4. Restez en mode **Testing** et ajoutez l'adresse Gmail de test comme
   utilisateur autorisé. Ce mode plafonne à 100 utilisateurs — largement assez
   pour la phase pilote, et il évite d'attendre la vérification pour commencer.

> ⚠️ **En mode Testing, les refresh tokens Google expirent au bout de 7 jours.**
> Passé ce délai, l'application perd l'accès à la boîte connectée et
> l'ingestion s'arrête, sans que rien ne l'annonce autrement que par des
> erreurs d'authentification dans les journaux. Ce n'est pas un bug du projet :
> c'est une limite du mode test de Google.
>
> Pendant la phase de test, il suffit de repasser par
> `/auth/google` pour reconnecter la boîte. Cette expiration disparaît une fois
> l'application vérifiée (publiée en **In production**).

### 3c. Identifiants OAuth

**Credentials → Create credentials → OAuth client ID → Web application**.
Vous obtenez `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`. L'URL de redirection
sera ajoutée à l'étape 5.

### 3d. Pub/Sub

1. **Pub/Sub → Topics → Create topic**, nommé par exemple `gmail-notifications`.
   Son nom complet (`projects/VOTRE-PROJET/topics/gmail-notifications`) sera
   `GOOGLE_PUBSUB_TOPIC`.
2. Sur ce topic, **Permissions → Add principal** :
   - principal : `gmail-api-push@system.gserviceaccount.com`
   - rôle : **Pub/Sub Publisher**

   Sans cette autorisation, l'activation de l'écoute Gmail échoue avec une
   erreur peu explicite. C'est l'oubli le plus fréquent.
3. Créez un **compte de service** (IAM → Service accounts), par exemple
   `gmail-push`. Son adresse sera `GOOGLE_PUBSUB_SERVICE_ACCOUNT`.
4. La souscription push sera créée à l'étape 5, quand l'URL existera.

---

## Étape 4 — Déployer

> **Alternative pour la seule phase de test : un tunnel vers votre machine.**
>
> Shopify et Google exigent une adresse HTTPS publique, mais celle-ci peut
> pointer vers votre ordinateur plutôt que vers un hébergeur :
>
> ```bash
> cloudflared tunnel --url http://localhost:3000    # ou : ngrok http 3000
> ```
>
> Vous obtenez une URL du type `https://xxx.trycloudflare.com` à utiliser comme
> `APP_URL` partout où le guide dit « votre adresse ». Vous ne payez rien
> pendant les essais, et vous voyez les journaux en direct dans votre terminal.
>
> Deux limites : l'URL change à chaque redémarrage du tunnel — il faut alors la
> remettre à jour chez Shopify **et** chez Google, ce qui est vite fastidieux —
> et rien ne tourne quand votre machine est éteinte. Pour un aller-retour rapide
> c'est confortable ; dès que le test s'étale sur plusieurs jours, déployez.
>
> N'oubliez pas de lancer aussi `npm run dev:worker` : sans les workers, les
> mails entrent en base mais ne sont ni classés ni rédigés.

1. Poussez le projet sur un dépôt GitHub auquel Render a accès.
2. Sur **render.com** : **New → Blueprint**, sélectionnez le dépôt. Render lit
   `render.yaml` et crée les cinq composants d'un coup : l'API, les workers, le
   cron, la base PostgreSQL et le Redis.
3. Render demandera les valeurs marquées comme secrètes. Renseignez :
   `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET`, `GOOGLE_PUBSUB_TOPIC`,
   `GOOGLE_PUBSUB_SERVICE_ACCOUNT`, et la clé du fournisseur d'IA choisi.
   Laissez `APP_URL` vide pour l'instant.

   Deux d'entre elles méritent une note :

   - **`ADMIN_PASSWORD`** (12 caractères minimum) ouvre la console
     d'administration. Sans elle, la console n'existe pas et tous les
     identifiants ci-dessus ne se règlent que par cet écran Render.
     Générez-la : `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`.
   - **`AI_PROVIDER`** vaut `anthropic` par défaut. Pour DeepSeek, passez-la à
     `deepseek` sur le service `csav-api` — le worker et le cron en héritent —
     et renseignez `DEEPSEEK_API_KEY`.

   Rien de tout cela n'est définitif : une fois l'application en ligne, ces
   identifiants se modifient depuis `/admin` sans redéploiement. Seules
   `DATABASE_URL`, `REDIS_URL`, `APP_URL`, `ENCRYPTION_KEY` et `ADMIN_PASSWORD`
   restent obligatoirement des variables Render.
4. `ENCRYPTION_KEY` est générée automatiquement par Render, et recopiée dans les
   workers et le cron. **Ne la changez jamais après coup** : elle déchiffre les
   tokens Shopify et Google déjà en base, ainsi que les identifiants réglés
   depuis la console. La modifier revient à déconnecter tous les marchands.
5. Lancez le déploiement. Les migrations de base s'appliquent automatiquement
   avant la mise en service (`preDeployCommand`).

Quand le service web est vert, Render affiche son adresse, du type
`https://csav-api.onrender.com`.

> **Si vous n'utilisez pas Render** : le `Dockerfile` construit une image unique
> pour les trois processus. Lancez `node dist/index.js` pour l'API,
> `node dist/worker.js` pour les workers, `node dist/cron.js` une fois par jour.
> Appliquez `npx prisma migrate deploy` à chaque déploiement, avant de basculer
> le trafic.

---

## Étape 4 bis — Nom de domaine

Dès le déploiement, Render vous donne une adresse gratuite du type
`https://csav-api.onrender.com`. Elle fonctionne, elle est en HTTPS, et elle
suffit pour tester. Mais un marchand à qui vous demandez d'autoriser l'accès à
sa boîte mail voit cette URL sur l'écran de consentement Google : `onrender.com`
inspire moins confiance que votre propre domaine.

**Faites ce choix maintenant, avant l'étape 5.** Changer de domaine plus tard
oblige à refaire le rebouclage en quatre endroits — `APP_URL`, Shopify, l'URI de
redirection Google et l'audience Pub/Sub — et à repasser par la validation
Google si elle est déjà lancée. Un quart d'heure maintenant, une demi-journée
plus tard.

### Acheter le domaine

| Registrar | Prix indicatif | Note |
|---|---|---|
| **OVH** | 7–12 €/an | Français, facturation française |
| **Gandi** | 15–20 €/an | Français, interface soignée |
| **Cloudflare Registrar** | prix coûtant, ~9 €/an | Le moins cher, mais pas de `.fr` |
| **Namecheap** | 8–12 €/an | Correct, américain |

Pour un SaaS vendu à des marchands français, un `.fr` chez un registrar français
est cohérent avec le discours « vos données restent en Europe » tenu au reste du
dossier.

### Choisir l'adresse : un sous-domaine, pas la racine

Réservez `app.` ou `sav.` à l'application, et gardez la racine libre pour un
futur site vitrine :

```
sav.votredomaine.fr     →  l'application
votredomaine.fr         →  plus tard, la page de présentation
```

Un sous-domaine se branche avec un simple CNAME, alors que la racine d'un
domaine demande un enregistrement A ou ALIAS que tous les registrars ne gèrent
pas correctement.

### Le brancher sur Render

1. Render → service `csav-api` → **Settings → Custom Domains → Add Custom
   Domain**. Saisissez `sav.votredomaine.fr`.
2. Render affiche l'enregistrement DNS à créer. Chez votre registrar, zone DNS :

   | Type | Nom | Valeur |
   |---|---|---|
   | CNAME | `sav` | `csav-api.onrender.com` |

   Pour la racine plutôt qu'un sous-domaine, Render demande un `A` vers son IP
   (indiquée dans l'interface) ou un `ALIAS`/`ANAME` si votre registrar le
   propose.
3. Attendez la propagation — quelques minutes en général, jusqu'à quelques
   heures. Render vérifie, puis émet un certificat TLS Let's Encrypt
   automatiquement. Rien à installer, rien à renouveler.

Une fois le domaine vert dans Render, c'est **lui** que vous utilisez partout à
l'étape suivante, et non l'adresse `onrender.com`.

---

## Étape 5 — Reboucler les URL

Maintenant que l'adresse existe, il faut la déclarer partout. Remplacez
`https://votre-app.onrender.com` par la vôtre — celle de votre domaine
personnalisé si vous en avez branché un à l'étape précédente, sinon l'adresse
`onrender.com`. Les quatre déclarations qui suivent doivent porter **la même**
adresse, à la lettre près.

**Sur Render**, service `csav-api` → Environment :

```
APP_URL = https://votre-app.onrender.com
```

Redéployez pour que la valeur soit prise en compte. Elle se propage aux workers
et au cron.

**Sur Shopify Partners**, dans la configuration de l'app :

- App URL : `https://votre-app.onrender.com/dashboard`
- Allowed redirection URL : `https://votre-app.onrender.com/auth/shopify/callback`
- Webhook de désinstallation : sujet `app/uninstalled`, URL
  `https://votre-app.onrender.com/webhooks/shopify/app-uninstalled`, format JSON.

**Sur Google Cloud**, dans l'identifiant OAuth :

- Authorized redirect URI : `https://votre-app.onrender.com/auth/google/callback`

**Sur Google Cloud**, Pub/Sub → votre topic → **Create subscription** :

- Type : **Push**
- Endpoint URL : `https://votre-app.onrender.com/webhooks/gmail`
- Cochez **Enable authentication**, choisissez le compte de service créé plus tôt
- Audience : `https://votre-app.onrender.com/webhooks/gmail`

L'application vérifie l'émetteur et l'audience du jeton à chaque notification.
Si l'audience ne correspond pas exactement, les notifications sont rejetées en
401 — c'est voulu, mais c'est aussi une source classique de confusion.

---

## Étape 5 bis — Vérifier les branchements avant de tester

Ouvrez `https://votre-app.onrender.com/admin` et entrez `ADMIN_PASSWORD`. Chaque
groupe a un bouton **Tester la connexion** qui fait un vrai appel :

| Groupe | Ce que le test prouve |
|---|---|
| Intelligence artificielle | La clé est acceptée et le modèle répond. Distingue une clé refusée (401) d'un compte sans crédit (402) et d'un domaine bloqué par le réseau. |
| Google / Gmail | Google reconnaît votre application OAuth. Aucun compte marchand n'est touché. |
| Shopify | Les identifiants sont présents ; dès qu'une boutique est installée, le test appelle réellement son Admin API. |

Faire ces trois tests prend une minute et évite de chercher une panne d'ingestion
alors que le problème est une clé mal collée. En ligne de commande, l'équivalent
pour l'IA seule est `npm run check:ai` — mais il lit les variables
d'environnement, pas les réglages de la console.

---

## Étape 6 — Préparer le jeu de test

L'application ne peut rattacher un mail à une commande que si les données
existent. Une boutique de développement vide donnera systématiquement
« aucune commande rattachée » — ce qui est le bon comportement, mais ne teste
rien d'intéressant.

Il vous faut **trois adresses email distinctes** :

| Rôle | Exemple | Usage |
|---|---|---|
| Boîte SAV | `sav.test@gmail.com` | Celle que vous connectez à l'application |
| Client A | `client.a@gmail.com` | Email du client sur les commandes de test, et expéditeur des mails |
| Client B | `client.b@gmail.com` | Pour tester le cas ambigu (plusieurs commandes) |

Seule la boîte SAV doit être un compte **Gmail** (c'est elle qu'on connecte).
Les deux adresses client peuvent être n'importe quelles adresses depuis
lesquelles vous savez envoyer un mail : une perso, un autre fournisseur, peu
importe. Évitez en revanche les alias en `+` : Gmail sait les recevoir mais pas
envoyer depuis, et ici vous devez envoyer.

Ce qui compte : **l'adresse d'expédition du mail de test doit être exactement
celle enregistrée comme email client sur la commande Shopify.** C'est sur cette
égalité que repose le rattachement.

Enfin, n'envoyez jamais le mail de test depuis la boîte SAV elle-même :
l'application ignore ses propres messages, sinon elle se répondrait en boucle.

### Monter la boutique de test

1. **Activer les paiements de test.** Boutique → *Settings → Payments →
   (Bogus Gateway / passerelle de test)*. Sans paiement enregistré, la commande
   n'a aucune transaction remboursable et le bouton rembourser renverra
   « aucune transaction remboursable ».
2. **Créer deux ou trois produits** avec des noms reconnaissables.
3. **Passer les commandes de test depuis la vitrine**, en payant avec la carte
   de test (numéro `1`, date future, CVV `111`). À la caisse, saisissez comme
   email client **`client.a@gmail.com`** — c'est cette adresse qui permettra le
   rattachement.
4. **Ajouter un suivi sur une commande.** *Orders → la commande → Fulfill item*,
   puis renseignez un transporteur et un numéro de suivi. Sans ça, le brouillon
   WISMO n'a rien à annoncer et se contentera de dire que la commande n'est pas
   encore expédiée.
5. **Pour le cas ambigu** : passez **trois commandes** avec l'adresse
   `client.b@gmail.com`.

### Installer

```
https://votre-app.onrender.com/auth/shopify?shop=votre-boutique-test.myshopify.com
```

Le parcours enchaîne : autorisation Shopify → autorisation Google → dashboard.

### Les trois mails à envoyer

Envoyez-les **à** la boîte SAV connectée, **depuis** l'adresse client concernée.

| Depuis | Objet / contenu | Ce que ça doit produire |
|---|---|---|
| `client.a@…` | « Où en est ma commande #1001 ? » (mettez le vrai numéro) | Rattachement direct par le numéro cité, confiance élevée, brouillon citant le transporteur et le suivi |
| `client.a@…` | « Bonjour, je n'ai toujours rien reçu, pouvez-vous m'aider ? » | Rattachement par l'adresse email — une seule commande, donc pas d'ambiguïté |
| `client.b@…` | Le même message, sans numéro | **Trois commandes correspondent** : le brouillon doit demander une précision, et la colonne de droite doit proposer de rattacher à la main |

Le troisième est le plus important : c'est le comportement sur lequel repose la
confiance dans l'outil. S'il choisit une commande au lieu de demander, il y a un
problème.

Comptez une à deux minutes entre l'envoi et l'apparition du ticket : Gmail
notifie, la file traite, l'API Claude répond.

### Si rien n'arrive

Dans l'ordre, sur les journaux Render :

1. **Service web** — voyez-vous une ligne pour `POST /webhooks/gmail` ? Non :
   le problème vient de la souscription Pub/Sub. Un 401 : l'audience ne
   correspond pas.
2. **Worker** — le job d'ingestion s'exécute-t-il ? Une erreur Shopify ou
   Anthropic apparaîtra ici.
3. **Dashboard** — la pastille en haut à droite indique « écoute inactive » si
   le watch Gmail n'est pas actif.

Trois causes reviennent le plus souvent :

- **Le mail vient de la boîte connectée elle-même.** L'application ignore ses
  propres messages, sinon elle se répondrait en boucle.
- **Ça marchait, et ça s'est arrêté au bout d'une semaine.** C'est l'expiration
  des refresh tokens en mode Testing chez Google (voir étape 3b). Repassez par
  `/auth/google` pour reconnecter la boîte.
- **Le ticket apparaît mais sans commande.** L'adresse d'expédition ne
  correspond pas à l'email client de la commande Shopify. Vérifiez-la dans
  *Orders → la commande → Contact information*.

---

## Avant d'ouvrir au public

Quatre chantiers, indépendants les uns des autres :

1. **Vérification Google** — obligatoire pour dépasser 100 utilisateurs. Les
   scopes Gmail sont classés sensibles, ce qui implique un audit de sécurité
   par un cabinet agréé (CASA). Comptez 6 à 10 semaines et un coût d'audit.
   C'est le chemin critique : lancez la demande dès que l'application tourne.
2. **Validation Shopify** — pour figurer sur l'App Store. Exige notamment les
   webhooks de confidentialité `customers/redact`, `shop/redact` et
   `customers/data_request`, qui ne sont **pas encore implémentés**.
3. **Facturation** — Shopify Billing API, pour encaisser sans monter un système
   de paiement séparé.
4. **Contrat de sous-traitance** — le marchand est responsable de traitement,
   vous êtes sous-traitant. Voir [06-rgpd.md](06-rgpd.md).

---

## Points de vigilance en production

- **`ENCRYPTION_KEY` est irremplaçable.** Sauvegardez-la hors de Render. Sans
  elle, les tokens en base sont illisibles et tous les marchands doivent
  reconnecter leurs comptes.
- **Le cron n'est pas optionnel.** Le watch Gmail expire au bout de 7 jours sans
  produire la moindre erreur : l'ingestion s'arrête et rien ne le signale.
  Vérifiez que le job `csav-cron` s'exécute bien tous les jours.
- **Ne mettez jamais `SHOPIFY_MOCK` ou `GMAIL_MOCK` à 1 en production** :
  l'application refuse de démarrer, c'est délibéré.
- **Surveillez la file Redis.** Si les jobs s'accumulent, c'est que les workers
  sont tombés ou que l'API Claude répond en erreur.
- **`ADMIN_PASSWORD` protège tous les identifiants de la plateforme.** Traitez-la
  comme un secret de production : longue, unique, hors du dépôt. Les connexions
  réussies et refusées sont journalisées avec l'IP.
- **Le plan gratuit de Render met les services en veille** après inactivité. Un
  service web endormi ne répond pas assez vite à Pub/Sub, qui abandonne la
  notification. Prenez un plan payant pour l'API et le worker.

---

## Domaine propre : `sav.runningupscale.com`

L'adresse `csav-api.onrender.com` fonctionne, mais elle dit « prestataire
technique » à un fournisseur ou à un agent, et elle est impossible à dicter au
téléphone. Un sous-domaine de la boutique règle les deux.

### Pourquoi un sous-domaine, et pas `runningupscale.com/sav`

`runningupscale.com` et `www.runningupscale.com` pointent sur Shopify : c'est
Shopify qui sert **toutes** les pages du domaine, et il ne laisse pas confier
un chemin (`/sav`) à un autre serveur. Le proxy d'appli de Shopify
(`/apps/…`) existe, mais il retire les cookies : impossible d'y garder une
session ouverte. Et l'outil est construit pour vivre à la racine de son
adresse. Le sous-domaine, lui, ne touche ni à Shopify ni au code : une ligne
DNS suffit. `runningupscale.com/sav` devient ensuite un raccourci (étape 4).

Le domaine est déclaré dans `render.yaml` (`services[csav-api].domains`) et non
posé à la main dans l'interface : un domaine cliqué disparaît au prochain
environnement recréé depuis ce fichier, et personne ne se souvient de le
remettre.

### 1. L'enregistrement DNS, chez o2switch

Les DNS de `runningupscale.com` sont chez **o2switch** (serveurs
`ns1.o2switch.net`), pas chez Shopify. cPanel o2switch → **Zone Editor**
(Éditeur de zone) → `runningupscale.com` → **+ CNAME** :

| Type | Nom | Valeur |
|---|---|---|
| CNAME | `sav` | `csav-api.onrender.com` |

**Ne touchez à rien d'autre** dans la zone : l'enregistrement `A` de la racine
et le CNAME `www` font marcher la boutique.

Un CNAME et non un A : l'adresse IP de Render change sans prévenir, le nom
d'hôte non.

### 2. Le domaine côté Render

Si le Blueprint est synchronisé, le domaine apparaît seul dans Render →
`csav-api` → **Settings → Custom Domains**. Sinon, **Add Custom Domain** →
`sav.runningupscale.com`. Render vérifie l'enregistrement (quelques minutes,
parfois quelques heures) puis émet seul le certificat TLS. Tant qu'il n'est pas
émis, le navigateur affiche un avertissement de sécurité — c'est attendu, pas
une panne. Attendez la coche verte avant l'étape suivante.

### 3. Ce qu'il faut basculer *ensuite*, dans cet ordre

`APP_URL` fabrique quatre choses qui vivent hors de l'application : les
adresses de retour OAuth (Google, Shopify), l'audience des notifications
Gmail, et les liens de travail transmis aux ateliers et aux agences. La changer
sans prévenir les tiers concernés coupe les connexions. Toujours **ajouter** la
nouvelle adresse à côté de l'ancienne, jamais remplacer : l'ancienne doit
rester valable le temps de la bascule.

1. **Google Cloud Console** → identifiants OAuth → ajouter l'URI de redirection
   `https://sav.runningupscale.com/auth/google/callback`. Si Google le
   réclame, ajoutez aussi `runningupscale.com` aux **domaines autorisés** de
   l'écran de consentement ; la preuve de propriété se fait par un
   enregistrement `TXT` dans la même zone o2switch.
2. **Chaque appli Shopify** — il y en a une par boutique (voir
   `docs/13-ajouter-une-boutique.md`) → **Configuration** :
   - URL de l'appli : `https://sav.runningupscale.com/auth/shopify`
   - URL de redirection autorisée : ajouter
     `https://sav.runningupscale.com/auth/shopify/callback`

   Publiez la nouvelle version de chaque appli pour que la configuration
   s'applique.
3. **Render** → service `csav-api` → `APP_URL` =
   `https://sav.runningupscale.com`. Le worker et le cron la recopient
   automatiquement (`fromService`), rien à faire de leur côté.
4. **Google Cloud → Pub/Sub** → la souscription push → **Modifier** :
   - Endpoint URL : `https://sav.runningupscale.com/webhooks/gmail`
   - Audience : `https://sav.runningupscale.com/webhooks/gmail`

   À faire **juste après** l'étape 3 : l'application refuse en 401 toute
   notification dont l'audience n'est pas `APP_URL` + `/webhooks/gmail`. Entre
   les deux, Pub/Sub garde les notifications refusées et les rejoue, et un
   écran de l'outil ouvert relève Gmail toutes les minutes : rien ne se perd,
   l'arrivée est seulement moins instantanée quelques minutes.
5. **Vérifier** : console `/admin` → **Tester la connexion** sur chaque groupe ;
   Réglages → Connexions → **Relever maintenant**. Un mail de test envoyé à la
   boîte doit apparaître dans la file en quelques secondes.

L'adresse `onrender.com` continue de répondre après la bascule, et c'est
voulu : les liens de travail déjà transmis aux ateliers et aux agences la
portent en dur. Les couper au moment précis où l'on gagne une jolie URL serait
un mauvais échange.

### 4. Et `runningupscale.com/sav` ?

Une redirection d'URL Shopify (admin Shopify → **Boutique en ligne →
Navigation → Redirections d'URL**) accepte une cible externe :
`/sav` → `https://sav.runningupscale.com`. C'est l'adresse qu'on retient de
tête ; une fois arrivé, la barre d'adresse affiche le sous-domaine.
