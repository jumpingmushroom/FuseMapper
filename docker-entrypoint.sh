#!/bin/sh
set -e

# Resolve the SQLite database file from DATABASE_URL (strip the "file:" prefix).
DB_FILE="${DATABASE_URL#file:}"
DB_DIR="$(dirname "$DB_FILE")"
BACKUP_DIR="$DB_DIR/backups"

# Back up the existing database before any schema sync, so a destructive
# schema change is always recoverable. Keep the 10 most recent backups.
if [ -f "$DB_FILE" ]; then
  mkdir -p "$BACKUP_DIR"
  TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
  cp "$DB_FILE" "$BACKUP_DIR/fusemapper-$TIMESTAMP.db"
  echo "[backup] saved $BACKUP_DIR/fusemapper-$TIMESTAMP.db"
  # Prune all but the 10 newest backups.
  ls -1t "$BACKUP_DIR"/fusemapper-*.db 2>/dev/null | tail -n +11 | while read -r old; do
    rm -f "$old"
  done
fi

# Sync the schema. No --accept-data-loss: if a change would destroy data,
# push aborts instead of silently dropping columns/tables. Restore from a
# backup above and adopt a proper migration if that happens.
npx prisma db push --skip-generate

# Run one-shot data migrations (idempotent via log-sidecar check)
node /app/server/dist/scripts/migrate-room-colors.js || echo "[room-color migration] skipped or failed (non-fatal)"

exec "$@"
