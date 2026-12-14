import { createScopedClient, type Scope } from "./scope";

/** Enheten för ett anrop utanför `withUnit`: den inloggades. Hämtas först när den behövs. */
async function sessionScope(): Promise<Scope> {
  const { currentUnitId } = await import("./auth");
  return { unitId: await currentUnitId() };
}

type Client = ReturnType<typeof createScopedClient>;
const g = globalThis as unknown as { prisma?: Client };

/** En enda Prisma-klient per process. Alla anrop går genom spärren för enheter (scope.ts). */
export const prisma: Client = g.prisma ?? createScopedClient(sessionScope);

if (process.env.NODE_ENV !== "production") g.prisma = prisma;
