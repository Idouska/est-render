# Fiche Fresco Marché : la seule source de vérité

À jour le 14 décembre 2026. Si une condition change, on met d'abord cette fiche à jour, puis VIGIE repère les articles touchés.

## Qui est Fresco Marché

- Grossiste en **fruits, légumes et œufs** pour les professionnels, à la boutique Shopify frescomarche.fr.
- Produits sélectionnés au **Marché international de Rungis**, avec des arrivages quotidiens.
- **Fresco Marché a quitté son magasin de Clichy.** Tout part de Rungis. On n'écrit plus jamais : Clichy, dépôt, magasin, « fournisseur voisin », « de proximité », « rayon de 5 km », « autour de chez vous ».
- L'identité légale de la société (raison sociale, siège, SIREN…) n'apparaît pas dans les articles. Elle est dans les mentions légales et les CGV du site.

## Clients, dans cet ordre

Supermarchés, restaurants, épiceries, primeurs, snacks, traiteurs, collectivités. Le site est réservé aux professionnels qui ont un SIRET.

## Conditions (les seules à écrire)

| Sujet | Ce qu'on écrit |
|---|---|
| Minimum de commande | 350 € |
| Livraison standard | Offerte. Commander 48 h à l'avance. |
| Livraison express | 24,99 €. Commandée avant 21 h, livrée le lendemain matin. |
| Jours et heures | Du lundi au samedi, de 7 h à 18 h. Pas de livraison le dimanche. |
| Fêtes 2026-2027 | Livraison le jeudi 24 et le jeudi 31 décembre. Pas de livraison le vendredi 25 décembre ni le vendredi 1er janvier. Samedi 26 décembre et samedi 2 janvier : selon les arrivages (Rungis en ouverture facultative). |
| Créneaux | Le matin (à partir de 7 h) ou l'après-midi (de 13 h à 17 h). |
| Zone | Paris et Île-de-France, zone par zone. Le client vérifie son code postal sur le site. Province sur demande, via la page contact. |
| Première commande | -10 % |
| Accès pro | Validé sous 24 heures. |
| Prix | Les prix du catalogue sont hors taxes, avec la TVA ajoutée au paiement. Dans un article, on n'écrit jamais « HT » et on ne cite aucun prix de produit (ils changent). |
| Bons plans | Arrivages, lots et fins de séries selon les disponibilités, sans prix barré. |
| Paiement | Carte bancaire, Apple Pay, Google Pay, Shop Pay. Prélèvement SEPA à 7 jours pour les comptes validés qui ont signé un mandat. |
| Réclamation | Sous 24 h à info@frescomarche.fr, avec le numéro de commande et une photo si possible. |
| Contact | De 8 h à 18 h. info@frescomarche.fr. Téléphone client en cours de confirmation : n'en mettre aucun dans un article tant que Rachid ne l'a pas confirmé. |

## Expressions interdites (anciennes conditions)

« Frescomarché » et « Frescomarché Pro » (on écrit toujours « Fresco Marché »), « livraison offerte sous 48 h » (on écrit « offerte en commandant 48 h à l'avance »), 7j/7, livraison le dimanche, « livré le jour même », « avant minuit », « 4 créneaux », 9h-10h, 12h30-13h30, 20h30-21h30, minimum 50 €, livraison 10 €, « offerte dès 100 € », « franco 100 € », express 19,90 €, « dès que possible », HT.

## Rayons du catalogue (liens internes à utiliser)

| Rayon | Lien |
|---|---|
| Fruits | `/pages/catalogue?rayon=fruits` |
| Légumes | `/pages/catalogue?rayon=legumes` |
| Herbes aromatiques | `/pages/catalogue?rayon=legumes&sous-categorie=herbes-aromatiques` |
| Fruits exotiques | `/pages/catalogue?rayon=fruits&sous-categorie=fruits-exotiques` |
| Légumes exotiques | `/pages/catalogue?rayon=legumes&sous-categorie=legumes-exotiques` |
| Œufs | `/pages/catalogue?rayon=oeufs` |
| Bons plans | `/pages/catalogue?rayon=bons-plans` |

**Le blog ne parle que de fruits, légumes et œufs.** Fresco Marché ne vend plus de viande, de charcuterie, de crèmerie, d'épicerie, de boissons, de surgelés ni de produits d'hygiène ou d'entretien. On n'en parle pas dans un article, même comme simple conseil. Seule exception : nommer un type de client (épicerie, supermarché…).

## Pages utiles

- Demander l'accès pro : `/pages/inscription-pro`
- Catalogue : `/pages/catalogue`
- FAQ : `/pages/faq`
- Contact : `/pages/contact`
- CGV : `/pages/cgv`

## Le blog dans Shopify

- Blog « Le Mag », handle `le-mag`, adresse `/blogs/le-mag/<handle-de-l-article>`.
- Titre Google d'un article : metafield `global.title_tag`. Texte Google : metafield `global.description_tag`.
- Lire avec `graphql_query`, écrire avec `articleCreate` ou `articleUpdate` (regarder le schéma avant toute mutation).
- Un article obsolète est **masqué** (`isPublished: false`), jamais supprimé.
- Avant de citer un produit comme vendu, vérifier dans Shopify qu'il est **ACTIF** : `collectionByIdentifier(identifier:{handle:"legumes"}) { products { nodes { title status } } }`.
- Avant de publier, vérifier que chaque lien interne répond (pas de page 404). Un lien vers un article qui n'existe pas est retiré.
