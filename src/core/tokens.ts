import { createHash, randomBytes } from "node:crypto";

/** En slumpad nyckel för länkar och inloggning. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Bara hashen sparas i databasen, så en läckt databas ger inga giltiga länkar. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
