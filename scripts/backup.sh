#!/bin/sh
# Scheduled backup script for TZW LTD Fire Management DB
set -e
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUTPUT_DIR="${BACKUP_DIR:-./database/exports}"
mkdir -p "$OUTPUT_DIR"
DATABASE_URL="${DATABASE_URL:-postgresql://tzw:tzw_secret@localhost:5432/fire_management}"
pg_dump "$DATABASE_URL" --no-owner --clean --if-exists -f "$OUTPUT_DIR/backup_${TIMESTAMP}.sql"
echo "Backup saved: $OUTPUT_DIR/backup_${TIMESTAMP}.sql"
