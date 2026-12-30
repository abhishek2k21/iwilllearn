#!/usr/bin/env bash
# Daily PostgreSQL backup script for iwilllearn (Docker Compose).
#
# Usage:
#   ./ops/backup-db.sh
#   BACKUP_DIR=/home/ubuntu/backups/iwilllearn RETENTION_DAYS=14 ./ops/backup-db.sh
#
# Features:
#   - Owner-only permissions (umask 077 -> 0600 archives)
#   - Streams pg_dump from the compose `postgres` container through gzip -9
#   - Verifies gzip integrity AND PostgreSQL dump header before atomic move
#   - Enforces retention pruning (default: 14 days)

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-${REPO_DIR}/docker-compose.yml}"
ENV_FILE="${ENV_FILE:-${REPO_DIR}/.env}"

read_env_var() {
  local key="$1"
  local fallback="$2"
  if [[ -f "${ENV_FILE}" ]]; then
    local val
    val="$(grep -E "^${key}=" "${ENV_FILE}" | tail -n 1 | cut -d'=' -f2- | tr -d '\r' || true)"
    val="${val%\"}"
    val="${val#\"}"
    val="${val%\'}"
    val="${val#\'}"
    if [[ -n "${val}" ]]; then
      printf '%s' "${val}"
      return 0
    fi
  fi
  printf '%s' "${fallback}"
}

DB_NAME="${POSTGRES_DB:-$(read_env_var POSTGRES_DB iwilllearn)}"
DB_USER="${POSTGRES_USER:-$(read_env_var POSTGRES_USER iwilllearn)}"
BACKUP_DIR="${BACKUP_DIR:-${HOME}/backups/iwilllearn}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

TIMESTAMP="$(date -u +%Y%m%d-%H%M%SZ)"
FINAL_FILE="${BACKUP_DIR}/iwilllearn-${TIMESTAMP}.sql.gz"
TMP_FILE="${FINAL_FILE}.tmp.$$"

cleanup() {
  rm -f "${TMP_FILE}"
}
trap cleanup EXIT

echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Starting pg_dump for db='${DB_NAME}' user='${DB_USER}'..."

docker compose -f "${COMPOSE_FILE}" exec -T postgres \
  pg_dump -U "${DB_USER}" -d "${DB_NAME}" --no-owner --no-acl \
  | gzip -9 > "${TMP_FILE}"

if [[ ! -s "${TMP_FILE}" ]]; then
  echo "ERROR: Backup archive is empty: ${TMP_FILE}" >&2
  exit 1
fi

gzip -t "${TMP_FILE}"
if ! gzip -dc "${TMP_FILE}" | head -n 30 | grep -q "PostgreSQL database dump"; then
  echo "ERROR: Backup archive missing PostgreSQL dump header: ${TMP_FILE}" >&2
  exit 1
fi

mv "${TMP_FILE}" "${FINAL_FILE}"
chmod 600 "${FINAL_FILE}"

# Prune backups strictly older than RETENTION_DAYS (default 14 days).
find "${BACKUP_DIR}" -maxdepth 1 -type f -name 'iwilllearn-*.sql.gz' -mtime +"${RETENTION_DAYS}" -delete

SIZE_HUMAN="$(du -h "${FINAL_FILE}" | awk '{print $1}')"
COUNT="$(find "${BACKUP_DIR}" -maxdepth 1 -type f -name 'iwilllearn-*.sql.gz' | wc -l | tr -d ' ')"
echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] OK backup='${FINAL_FILE}' size=${SIZE_HUMAN} retention_days=${RETENTION_DAYS} retained_files=${COUNT}"
