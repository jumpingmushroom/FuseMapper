#!/bin/sh
set -e

# Run prisma migrations (accept data loss for schema changes)
npx prisma db push --skip-generate --accept-data-loss

# Run one-shot data migrations (idempotent via log-sidecar check)
node /app/server/dist/scripts/migrate-room-colors.js || echo "[room-color migration] skipped or failed (non-fatal)"

exec "$@"
