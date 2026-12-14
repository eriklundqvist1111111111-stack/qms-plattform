/**
 * Ändringsloggen (docs/andringslogg.md). Loggen skrivs av databasen själv; appen talar bara om vem som gör
 * ändringen. Alla ändringar görs därför i `audited`: en transaktion där vem som ändrar är satt. Saknas det
 * stoppar databasen ändringen, så en ändring kan aldrig gå igenom utan att loggas.
 */
import { prisma } from "./db";
import { withUnit } from "./scope";

/** Den som gör ändringen. `id` är tomt när det inte är en inloggad användare (t.ex. "System"). */
export type Actor = { id: string | null; name: string; email: string | null };

/** Klienten inuti en ändring. Läs- och skrivanrop som på `prisma`, med samma spärr. */
export type Db = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export const SYSTEM: Actor = { id: null, name: "System", email: null };

export function actorOf(user: { id: string; name: string; email: string }): Actor {
  return { id: user.id, name: user.name, email: user.email };
}

/** Kör ändringarna i `fn` som en enda transaktion, loggade i `actor`s namn. */
export function audited<T>(actor: Actor, fn: (db: Db) => Promise<T>, timeout = 15_000): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT set_config('qms.actor_id', ${actor.id ?? ""}, true) AS a, set_config('qms.actor_name', ${actor.name}, true) AS b, set_config('qms.actor_email', ${actor.email ?? ""}, true) AS c`;
      return fn(tx);
    },
    { timeout, maxWait: 10_000 },
  );
}

/** En ändring som den inloggade gör på sin enhet: det vanliga fallet i sidornas åtgärder. */
export function asUser<T>(user: { id: string; name: string; email: string; unitId: string }, fn: (db: Db) => Promise<T>, timeout?: number): Promise<T> {
  return withUnit(user.unitId, () => audited(actorOf(user), fn, timeout));
}
