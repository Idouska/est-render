#!/usr/bin/env bash
# Récupère la dernière version du code et redémarre dessus.
set -euo pipefail
cd "$(dirname "$0")"
DOCKER=docker
docker info >/dev/null 2>&1 || DOCKER="sudo docker"
umask 077
mkdir -p sauvegardes
# Une copie de la base avant qu'une nouvelle version n'en change la structure.
$DOCKER compose exec -T postgres pg_dump -U csav -Fc csav > "sauvegardes/avant-mise-a-jour-$(date +%Y%m%d-%H%M%S).dump"
git pull --ff-only
$DOCKER compose up -d --build
$DOCKER image prune -f >/dev/null
$DOCKER compose ps
