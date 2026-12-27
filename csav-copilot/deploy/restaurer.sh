#!/usr/bin/env bash
# Remplace la base par un export : .dump, .sql, .sql.gz ou l'archive
# .tar.gz que Render fait télécharger. La base actuelle est sauvegardée avant.
set -euo pipefail
fichier=$(cd "$(dirname "${1:?Usage : ./restaurer.sh FICHIER}")" && pwd)/$(basename "$1")
[ -f "$fichier" ] || { echo "Fichier introuvable : $fichier" >&2; exit 1; }
cd "$(dirname "$0")"
umask 077
DOCKER=docker
docker info >/dev/null 2>&1 || DOCKER="sudo docker"
dans() { $DOCKER compose exec -T postgres "$@"; }

read -rp "Remplacer TOUTE la base actuelle par $(basename "$fichier") ? (oui/non) " ok
[ "$ok" = oui ] || exit 1

$DOCKER compose up -d --wait postgres
mkdir -p sauvegardes
avant=sauvegardes/avant-restauration-$(date +%Y%m%d-%H%M%S).dump
dans pg_dump -U csav -Fc csav > "$avant"
echo "Base actuelle gardée dans deploy/$avant"

# D'abord dans une base à part : un export illisible ne coûte rien.
dans dropdb -U csav --if-exists --force csav_nouvelle
dans createdb -U csav csav_nouvelle
options="-U csav -d csav_nouvelle --no-owner --no-privileges --exit-on-error"
case "$fichier" in
  *.tar.gz|*.tgz)
    dans sh -c "rm -rf /tmp/export && mkdir /tmp/export && tar xzf - -C /tmp/export" < "$fichier"
    dans sh -c "d=\$(dirname \"\$(find /tmp/export -name toc.dat | head -1)\") && pg_restore $options \"\$d\"; r=\$?; rm -rf /tmp/export; exit \$r" ;;
  *.sql.gz) gunzip -c "$fichier" | dans psql -q -v ON_ERROR_STOP=1 -U csav csav_nouvelle >/dev/null ;;
  *.sql) dans psql -q -v ON_ERROR_STOP=1 -U csav csav_nouvelle < "$fichier" >/dev/null ;;
  *) dans pg_restore $options < "$fichier" ;;
esac
dans psql -tAU csav csav_nouvelle -c 'select count(*) from "Merchant"' >/dev/null ||
  { echo "Cet export ne contient pas cSAV Copilot : rien n'a été changé." >&2; exit 1; }

$DOCKER compose stop api worker cron sauvegardes
dans dropdb -U csav --force csav
dans psql -qU csav postgres -c 'alter database csav_nouvelle rename to csav'
$DOCKER compose up -d
echo "Base restaurée."
