/**
 * Larmens regler (docs/sakerhet.md): vad som sparas om ett fel, och hur samma fel känns igen. Ren räkning
 * utan databas. Det som sparas ska gå att felsöka med, men inte innehålla en kunds uppgifter: e-postadresser
 * och id:n tas bort, och platsen sparas som mönster.
 */
import { createHash } from "node:crypto";

export const KINDS = ["render", "route", "action", "proxy", "client", "job", "test"] as const;
export type AlarmKind = (typeof KINDS)[number];

export const MESSAGE_MAX = 500;
export const STACK_MAX = 2000;
export const PLACE_MAX = 200;

/** Tar bort det som kan peka ut en person eller en kund ur en text: e-postadresser, långa id:n och nycklar. */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "‹e-post›")
    .replace(/\b[a-z0-9_-]{20,}\b/gi, "‹id›")
    .replace(/\b\d{6,}\b/g, "‹nummer›");
}

export function cleanMessage(message: string): string {
  return scrub(message.replace(/\s+/g, " ").trim()).slice(0, MESSAGE_MAX) || "(inget meddelande)";
}

/** De översta raderna i felets spår, utan uppgifter. */
export function cleanStack(stack: string | undefined): string {
  if (!stack) return "";
  return scrub(stack.split("\n").slice(1, 9).map((l) => l.trim()).join("\n")).slice(0, STACK_MAX);
}

/** Adresser där delen efter den första är en kod eller nyckel (QR-sidorna och länkarna utan inloggning). */
const CODE_ROUTES = new Set(["fix", "invite", "demo", "l", "ack"]);

/**
 * Platsen som mönster. Ramverket ger sidans mönster (/documents/[id]) för fel på servern. En adress från
 * webbläsaren (`fromBrowser`) görs om: frågedelen tas bort, och delar som är id:n, koder eller nycklar byts
 * mot [...], så att en kunds id aldrig sparas.
 */
export function cleanPlace(place: string, fromBrowser = false): string {
  const path = (place.split(/[?#]/)[0] ?? "").replace(/^\/app(?=\/)/, "").replace(/\/(page|route|layout)$/, "") || "/";
  if (!fromBrowser) return path.slice(0, PLACE_MAX);
  const parts = path.split("/");
  const first = parts[1] ?? "";
  const out = parts.map((p, i) => {
    if (i === 2 && (first.length === 1 || CODE_ROUTES.has(first))) return "[...]";
    return /\d/.test(p) && p.length >= 6 ? "[...]" : p.length >= 20 ? "[...]" : p;
  });
  return out.join("/").slice(0, PLACE_MAX);
}

/** Samma sort, plats och meddelande (utan siffror) är samma fel. */
export function fingerprintOf(kind: string, place: string, message: string): string {
  return createHash("sha256").update(`${kind}|${place}|${message.replace(/\d+/g, "0")}`).digest("hex");
}

/** Ramverkets egna "fel" för omdirigering och sidan finns inte är inga fel. */
export function isControlFlow(err: unknown): boolean {
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : "";
  return digest.startsWith("NEXT_") || digest === "DYNAMIC_SERVER_USAGE" || digest === "BAILOUT_TO_CLIENT_SIDE_RENDERING";
}

/** Morgonkörningen ska ha gått inom den här tiden, annars larmar ägarsidan. */
export const JOB_LATE_HOURS = 26;

export function jobState(run: { lastOkAt: Date | null; lastFailAt: Date | null } | null, now: Date): "never" | "ok" | "late" | "failed" {
  if (!run || (!run.lastOkAt && !run.lastFailAt)) return "never";
  if (run.lastFailAt && (!run.lastOkAt || run.lastFailAt > run.lastOkAt)) return "failed";
  return now.getTime() - run.lastOkAt!.getTime() > JOB_LATE_HOURS * 3_600_000 ? "late" : "ok";
}
