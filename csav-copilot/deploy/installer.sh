#!/usr/bin/env bash
# Première installation. Sans danger à relancer : un .env existant est gardé.
set -euo pipefail
cd "$(dirname "$0")"
umask 077

if [ ! -f .env ]; then
  echo "Où tourne l'outil ?"
  echo "  1) un serveur avec une adresse publique (Oracle)"
  echo "  2) un ordinateur à la maison (tunnel Cloudflare)"
  read -rp "Choix [1] : " choix
  read -rp "Adresse du SAV, sans https:// (ex. sav.maboutique.com) : " domaine
  [[ "$domaine" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || { echo "Adresse invalide." >&2; exit 1; }

  jeton=""; profil=serveur
  if [ "${choix:-1}" = 2 ]; then
    profil=maison
    read -rsp "Jeton du tunnel Cloudflare (invisible) : " jeton; echo
    [ -n "$jeton" ] || { echo "Le jeton est obligatoire." >&2; exit 1; }
  fi

  echo "ENCRYPTION_KEY de l'ancien hébergeur, pour relire une base restaurée."
  read -rsp "Collez-la (invisible), ou Entrée pour en créer une : " cle; echo
  [ -n "$cle" ] || cle=$(openssl rand -base64 32)
  [ "$(printf '%s' "$cle" | openssl base64 -d -A 2>/dev/null | wc -c | tr -d ' ')" = 32 ] ||
    { echo "Clé invalide : 32 octets en base64 attendus." >&2; exit 1; }

  read -rsp "Mot de passe de la console /admin, 12 caractères minimum (invisible) : " admin; echo
  [[ "$admin" =~ ^[A-Za-z0-9._@%+=:,/-]{12,}$ ]] ||
    { echo "12 caractères minimum : lettres, chiffres et . _ @ % + = : , / -" >&2; exit 1; }

  cat > .env <<ENV
COMPOSE_PROFILES=$profil
DOMAINE=$domaine
APP_URL=https://$domaine
TUNNEL_TOKEN=$jeton
POSTGRES_PASSWORD=$(openssl rand -hex 24)
ENCRYPTION_KEY=$cle
ADMIN_PASSWORD=$admin
LOG_LEVEL=info
SHOPIFY_SCOPES=read_orders,read_customers,read_fulfillments,write_fulfillments,write_orders,read_products,read_inventory,write_draft_orders
GOOGLE_SCOPES=https://www.googleapis.com/auth/gmail.readonly,https://www.googleapis.com/auth/gmail.compose,https://www.googleapis.com/auth/gmail.send,https://www.googleapis.com/auth/gmail.modify
ENV
  echo "Réglages enregistrés dans deploy/.env. Gardez-en une copie hors de cette machine."
fi

if ! command -v docker >/dev/null; then
  [ "$(uname)" = Linux ] || { echo "Installez Docker Desktop, puis relancez." >&2; exit 1; }
  curl -fsSL https://get.docker.com | sudo sh
fi
DOCKER=docker
docker info >/dev/null 2>&1 || DOCKER="sudo docker"

# Les images Ubuntu d'Oracle bloquent tout sauf SSH, même quand le réseau du
# cloud est ouvert.
if grep -q '^COMPOSE_PROFILES=serveur' .env && command -v iptables >/dev/null; then
  for port in 80 443; do
    sudo iptables -C INPUT -p tcp --dport $port -j ACCEPT 2>/dev/null ||
      sudo iptables -I INPUT -p tcp --dport $port -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null; then sudo netfilter-persistent save >/dev/null; fi
fi

mkdir -p sauvegardes
$DOCKER compose up -d --build
echo "C'est lancé : $(grep '^APP_URL=' .env | cut -d= -f2-)"
