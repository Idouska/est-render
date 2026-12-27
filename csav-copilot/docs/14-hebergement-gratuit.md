# Héberger sans rien payer

Tout l'outil sur une seule machine — application, base, sauvegardes, HTTPS —
installé par `deploy/installer.sh`. Deux façons d'avoir la machine gratuitement :

| | Serveur Oracle « Always Free » | Un ordinateur à la maison |
|---|---|---|
| Coût | 0 € | 0 € (hors électricité) |
| Carte bancaire | Demandée pour vérifier l'identité, pas débitée. Ni prépayée ni virtuelle | Aucune |
| Disponible | Jour et nuit | Tant que l'ordinateur est allumé et éveillé |
| Limites | Inscription parfois refusée, machines parfois épuisées, ni support ni garantie | Une coupure de courant ou d'Internet coupe l'outil |

Relevé le 27 décembre 2026 dans la [documentation d'Oracle](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
et sa [FAQ](https://www.oracle.com/cloud/free/faq/) : 2 cœurs ARM et 12 Go de
mémoire en tout. Ces offres changent : vérifiez avant de commencer.

**L'IA reste facturée à l'usage par son fournisseur** (Anthropic ou DeepSeek),
quel que soit l'hébergement. Sans crédit, les messages arrivent mais restent en
« Échec » : ni classement, ni commande rattachée, ni brouillon. On les traite à
la main, avec la recherche de commande et les réponses types.

## A. Serveur Oracle

1. Créez un compte sur <https://www.oracle.com/cloud/free/>. **Région : Paris,
   Marseille ou Francfort** — elle ne se change plus, et les machines gratuites
   n'existent que là. N'acceptez jamais « Upgrade to Pay As You Go » : c'est ce
   qui rend le compte facturable.
2. **Compute → Instances → Create** : image Ubuntu 24.04, forme
   `VM.Standard.A1.Flex`, **1 OCPU et 3 Go**, étiquette « Always Free-eligible ».
   Gardez la clé SSH proposée. « Out of host capacity » : réessayez plus tard,
   ou dans un autre domaine de disponibilité.
3. **Réseau de la machine → Security List → Ingress** : ouvrez les ports TCP 80
   et 443 depuis `0.0.0.0/0`.
4. Chez le gestionnaire du domaine, remplacez l'enregistrement de `sav.…` par un
   enregistrement **A** vers l'adresse IP de la machine.
5. Connectez-vous en SSH, puis :

   ```bash
   git clone https://github.com/idouska/est-render.git
   cd est-render/csav-copilot/deploy
   ./installer.sh
   ```

> Oracle peut reprendre une machine gratuite jugée inactive : sur 7 jours,
> processeur, réseau **et** mémoire tous sous 20 %. D'où 3 Go et non 12 : l'outil
> en occupe alors une vraie part. Le risque baisse, il ne disparaît pas — gardez
> des sauvegardes ailleurs.

## B. Ordinateur à la maison

1. Installez [Docker Desktop](https://www.docker.com/products/docker-desktop/) et
   réglez-le pour démarrer avec l'ordinateur. Désactivez la mise en veille.
2. Créez un compte Cloudflare gratuit et confiez-lui le DNS d'un domaine que vous
   possédez. **Attention si ce domaine porte une boutique ou des e-mails** : tous
   ses enregistrements doivent être recopiés avant, sinon ils tombent.
3. Dans Cloudflare, **Tunnels → Create** : copiez le jeton, puis ajoutez
   l'adresse publique `sav.votredomaine` vers le service `http://api:3000`.
4. Lancez les trois commandes ci-dessus, et choisissez 2.

## Récupérer les données de Render

L'export de `csav-db` (`.tar.gz`, `.dump` ou `.sql`) se recharge ainsi :

```bash
./restaurer.sh ~/export.tar.gz
```

À l'installation, donnez l'`ENCRYPTION_KEY` de Render : sans elle, les
conversations et les retours reviennent, mais les clés saisies dans `/admin` et
les connexions Shopify et Gmail sont à refaire.

Sans export, on repart d'une base vide : Shopify et Gmail se reconnectent, et
**Relever** (jusqu'à 6 mois) fait revenir les messages. Retours, stock de paires,
échanges avec l'atelier et réglages sont à ressaisir.

## Rebrancher la nouvelle adresse

Remplacez `ADRESSE` par la vôtre, par exemple `https://sav.votredomaine`.

1. `ADRESSE/admin` : clés Shopify, Google et IA, si elles ne sont pas revenues.
2. Shopify, configuration de l'application : URL `ADRESSE`, redirection
   `ADRESSE/auth/shopify/callback`.
3. Google Cloud → identifiant OAuth : redirection `ADRESSE/auth/google/callback`.
4. Google Cloud → Pub/Sub → abonnement : point de terminaison et audience
   `ADRESSE/webhooks/gmail`.
5. Dans l'outil, Réglages › Connexions : réautorisez Shopify et Gmail.
6. Renvoyez son lien à chaque fournisseur : l'ancien menait chez Render.

## Au quotidien

- **Mise à jour** : `./mettre-a-jour.sh`. Elle n'est plus automatique.
- **Sauvegardes** : une par jour dans `deploy/sauvegardes`, 14 jours gardés. Elles
  sont **sur la même machine** : copiez-les ailleurs chaque semaine, avec le
  fichier `deploy/.env`. Elles contiennent des données de clients.

  ```bash
  scp -r ubuntu@IP:est-render/csav-copilot/deploy/sauvegardes .
  ```
- **État** : `docker compose ps`. **Journaux** : `docker compose logs --tail 100 worker`.
