/**
 * Släpper ett kvarglömt migreringslås (docs/drift.md). Prisma tar ett lås i databasen medan migreringarna
 * körs, och släpper det när anslutningen stängs. Går anslutningen genom Neons anslutningspool stängs den inte
 * på riktigt, och då kan låset bli kvar och stoppa nästa bygge ("Timed out trying to acquire a postgres
 * advisory lock"). Skriptet avslutar anslutningar som håller låset men har stått stilla en stund. En
 * migrering som verkligen pågår står aldrig stilla så länge, och rörs inte.
 */
import { PrismaClient } from "@prisma/client";

/** Låsets nummer i Prisma Migrate. */
const LOCK_ID = 72707369;
const idleSeconds = Number(process.env.MIGRATION_LOCK_IDLE_SECONDS ?? 30);

async function main() {
  const db = new PrismaClient();
  try {
    const rows = await db.$queryRaw<{ pid: number; done: boolean }[]>`
      SELECT a.pid, pg_terminate_backend(a.pid) AS done
      FROM pg_locks l JOIN pg_stat_activity a ON a.pid = l.pid
      WHERE l.locktype = 'advisory' AND l.objid = ${LOCK_ID} AND l.granted
        AND a.pid <> pg_backend_pid() AND a.state = 'idle'
        AND a.state_change < now() - make_interval(secs => ${idleSeconds})`;
    console.log(rows.length ? `Släppte ett kvarglömt migreringslås (${rows.length} anslutning).` : "Inget kvarglömt migreringslås.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  // Går det inte att titta efter låset ska bygget ändå försöka migrera.
  console.log("Kunde inte titta efter ett kvarglömt migreringslås:", e instanceof Error ? e.message.replace(/\s+/g, " ").slice(0, 300) : e);
});
