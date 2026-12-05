#!/usr/bin/env bash
set -euo pipefail

# GATE CS 2027 — MongoDB Restore Script
if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path-to-backup.archive.gz>"
  exit 1
fi

BACKUP_FILE="$1"
if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "Error: Backup file not found: $BACKUP_FILE"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/backend/.env"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

if [[ -z "${MONGODB_URI:-}" ]]; then
  echo "Error: MONGODB_URI is not set in backend/.env"
  exit 1
fi

echo "Restoring MongoDB from '${BACKUP_FILE}'..."
mongorestore --uri="$MONGODB_URI" --archive="$BACKUP_FILE" --gzip --drop
echo "MongoDB restore complete."
