#!/usr/bin/env bash
# Migreringarna vid bygget på Vercel (docs/drift.md). De körs över den direkta anslutningen till databasen när
# den finns, inte genom Neons anslutningspool: Prismas migreringslås släpps först när anslutningen stängs, och
# genom poolen stängs den inte på riktigt. Ett lås som ändå har blivit kvar släpps först.
set -euo pipefail
DIRECT="${DATABASE_URL_UNPOOLED:-${POSTGRES_URL_NON_POOLING:-}}"
if [ -n "$DIRECT" ]; then
  echo "Migrerar över den direkta anslutningen till databasen."
  export DATABASE_URL="$DIRECT"
else
  echo "Ingen direkt anslutning är inställd: migrerar över DATABASE_URL."
fi
npx tsx scripts/release-stale-migration-lock.ts
npx prisma migrate deploy
