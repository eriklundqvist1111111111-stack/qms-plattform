#!/usr/bin/env bash
# Webbläsartesterna lokalt (dator och mobil), mot en ny databas med demoföretaget.
# Kräver Postgres på localhost. NOBUILD=1 hoppar över bygget. SPEC väljer tester.
set -u
cd "$(dirname "$0")/.."
PGURL=${PGURL:-postgresql://postgres:postgres@localhost:5432}
export DATABASE_URL="$PGURL/qms_e2e"
# Ägarsidans nyckel i testerna (e2e/demo.spec.ts). Påhittad, används bara här.
export OWNER_KEY="e2e-agarnyckel-0123456789"
# Nyckeln som tvåstegsinloggningens hemligheter krypteras med (docs/sakerhet.md).
export TWO_STEP_KEY="e2e-tvastegsnyckel-0123456789-abcdefgh"
# Nyckeln till morgonkörningen (e2e/mail.spec.ts). Påhittad. Ingen e-posttjänst är kopplad i testerna:
# det som skulle ha skickats loggas som "inte skickat".
export CRON_SECRET="e2e-morgonkorning-0123456789"
unset RESEND_API_KEY EMAIL_FROM
# Uppladdade filer hamnar i en mapp i testerna (src/core/files.ts), aldrig i den riktiga fillagringen.
unset BLOB_READ_WRITE_TOKEN
export FILE_STORE_DIR="${E2E_LOG_DIR:-/tmp/qms-e2e}/files"
rm -rf "$FILE_STORE_DIR"
LOG=${E2E_LOG_DIR:-/tmp/qms-e2e}
mkdir -p "$LOG"
fuser -k 3000/tcp >/dev/null 2>&1
pg_isready -q -h localhost || service postgresql start >/dev/null 2>&1
psql "$PGURL/postgres" -q -c "DROP DATABASE IF EXISTS qms_e2e" -c "CREATE DATABASE qms_e2e" || exit 1
npx prisma migrate deploy >/dev/null && npm run db:seed >/dev/null || { echo "Databasen kunde inte förberedas"; exit 1; }
# Ett eget företag med en inbjudan, för testet av inbjudningar (ett per skärmstorlek). Paketet Bara
# dokumenten: bara dokumentmodulen är på från början.
invite() { npx tsx scripts/create-company.ts --company "E2E $1" --name "E2E Ansvarig" --email "e2e-$1@test.invalid" --pack documents | tail -1; }
# Demon är inte öppen för alla: testerna går in med en personlig länk, som en riktig besökare.
E2E_DEMO_LINK=$(npx tsx scripts/demo-link.ts --name "Webbläsartesterna" | tail -1)
export E2E_DEMO_LINK
if [ -z "${NOBUILD:-}" ]; then npm run build > "$LOG/build.log" 2>&1 || { tail -30 "$LOG/build.log"; exit 1; }; fi
(npm start > "$LOG/server.log" 2>&1 &)
for _ in $(seq 30); do curl -sf -o /dev/null localhost:3000/login && break; sleep 1; done
[ -z "${PW_CHROMIUM:-}" ] && [ -x /opt/pw-browsers/chromium ] && export PW_CHROMIUM=/opt/pw-browsers/chromium
# shellcheck disable=SC2086
E2E_INVITE_LINK=$(invite dator) npx playwright test ${SPEC:-} --project dator --trace off
STATUS=$?
# Demon återställs mellan skärmstorlekarna, så att båda börjar likadant.
npm run db:seed >/dev/null
# shellcheck disable=SC2086
E2E_INVITE_LINK=$(invite mobil) npx playwright test ${SPEC:-} --project mobil --trace off || STATUS=1
fuser -k 3000/tcp >/dev/null 2>&1
exit $STATUS
