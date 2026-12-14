/**
 * Anmälan till demon (docs/demo.md): reglerna som rena funktioner. Demon är inte öppen för alla. Den som
 * vill prova anmäler sig på startsidan, och ägaren skapar en personlig länk som gäller en tid.
 */
import { z } from "zod";

/** Så länge gäller en demolänk. */
export const DEMO_LINK_DAYS = 14;
/** Fler anmälningar än så på en timme stoppas, så att formuläret inte kan fyllas av en robot. */
export const MAX_REQUESTS_PER_HOUR = 20;

export const demoRequestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  company: z.string().trim().min(1).max(100),
  // Mellanslag runt om tas bort före kontrollen, så att en inklistrad adress går igenom.
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
});

export type DemoRequestInput = z.infer<typeof demoRequestSchema>;

export type RequestStatus = "new" | "active" | "expired";

/** Ny (ingen länk än), aktiv (länken gäller) eller utgången. */
export function requestStatus(r: { tokenHash: string | null; expiresAt: Date | null }, now = new Date()): RequestStatus {
  if (!r.tokenHash || !r.expiresAt) return "new";
  return r.expiresAt > now ? "active" : "expired";
}
