import { Prisma } from "@prisma/client";

/** Försöker igen om något unikt krockade (P2002), t.ex. när två samtidigt blev de första att spara. */
export async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries || !(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
}
