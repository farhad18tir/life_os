#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Backing up PostgreSQL database..."
docker exec lifeos-postgres pg_dump -U "${SQL_ADMIN_USER:-postgres}" -d "${SQL_DB_NAME:-lifeos}" -Fc > "$BACKUP_DIR/lifeos_db_${TIMESTAMP}.dump"

echo "Backing up uploaded files volume..."
docker run --rm -v lifeos_uploads:/data -v "$(pwd)/$BACKUP_DIR":/backup alpine \
  tar czf "/backup/lifeos_uploads_${TIMESTAMP}.tar.gz" -C /data .

echo "Backup complete in $BACKUP_DIR"
