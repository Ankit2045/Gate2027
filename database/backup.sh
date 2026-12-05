#!/usr/bin/env bash
set -euo pipefail

# GATE CS 2027 — MongoDB Backup Script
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

BACKUP_DIR="${ROOT_DIR}/database/backups"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/gate_cs_2027_${STAMP}.archive.gz"

echo "Backing up MongoDB database..."
mongodump --uri="$MONGODB_URI" --archive="$OUT_FILE" --gzip
echo "Backup saved to: ${OUT_FILE}"
