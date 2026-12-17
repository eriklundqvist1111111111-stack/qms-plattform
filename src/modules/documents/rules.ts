/**
 * Dokumentregistrets regler, som rena funktioner: läget för ett dokument, versionsnummer och det som
 * skickas in från formulären. Hämtat från qms-appen.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { DocMessages } from "./messages";

/** Giltighetstider att välja bland, i månader. */
export const VALIDITY_MONTHS = [6, 12, 24, 36, 48, 60] as const;

export type DocStatus = (DateStatus & { tone: "danger" | "brand" | "neutral"; label: string }) | { kind: "obsolete"; days: 0; tone: "neutral"; label: string };

/** Läget för en version: ersatt, försenad, snart (inom varningstiden) eller planerad. Alltid med ett ord. */
export function docStatus(reviewIso: string, obsolete: boolean, today: string, warnDays: number, m: DocMessages): DocStatus {
  if (obsolete) return { kind: "obsolete", days: 0, tone: "neutral", label: m.statusObsolete };
  const s = dateStatus(reviewIso, today, warnDays);
  if (s.kind === "late") return { ...s, tone: "danger", label: m.statusLate };
  if (s.kind === "soon") return { ...s, tone: "brand", label: s.days === 0 ? m.statusToday : fmt(m.statusSoon, { n: s.days }) };
  return { ...s, tone: "neutral", label: m.statusPlanned };
}

/** "6 månader", "1 år", "2 år". */
export function monthsLabel(months: number, m: DocMessages): string {
  if (months === 12) return m.oneYear;
  return months % 12 === 0 ? fmt(m.years, { n: months / 12 }) : fmt(m.months, { n: months });
}

/**
 * Jämför versionsnummer naturligt: "2" < "10", "1.2" < "1.10". Text utan siffror jämförs som text.
 * Negativt om a är lägre än b.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.trim().split(/[.\-]/);
  const pb = b.trim().split(/[.\-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? "";
    const y = pb[i] ?? "";
    if (x === y) continue;
    if (x === "") return -1;
    if (y === "") return 1;
    const nx = Number(x);
    const ny = Number(y);
    if (Number.isFinite(nx) && Number.isFinite(ny)) return nx - ny;
    return x.localeCompare(y);
  }
  return 0;
}

/** Föreslår nästa versionsnummer: "3" → "4", "1.2" → "1.3". Annars tomt. */
export function nextVersion(current: string): string {
  const m = /^(.*?)(\d+)$/.exec(current.trim());
  if (!m) return "";
  return `${m[1]}${Number(m[2]) + 1}`;
}

/** Det som skickas in om ett dokument. Felen är nycklar till modulens texter. */
export const documentSchema = z.object({
  code: z.string().trim().min(1, "errCode").max(40, "errCode").transform((s) => s.toUpperCase()),
  title: z.string().trim().min(1, "errTitle").max(200, "errTitle"),
  areaId: z.string().min(1, "errArea").max(40, "errArea"),
  typeId: z.string().min(1, "errType").max(40, "errType"),
  ownerId: z.string().max(40).default(""),
  location: z.string().trim().max(300).default(""),
  /** Nivån Utökad: ett externt dokument, och vem som ger ut det. */
  external: z.string().optional().transform((v) => v === "on" || v === "1"),
  issuer: z.string().trim().max(200).default(""),
});

/** Nivån Utökad: så många år går det att spara ersatta versioner och indragna dokument. 0: tills vidare. */
export const KEEP_YEARS = [0, 3, 5, 10] as const;

/** Dagen något sparas till, räknat från dagen det ersattes eller drogs in. Null: tills vidare. */
export function keepUntil(fromIsoDay: string, years: number): string | null {
  return years > 0 ? addMonths(fromIsoDay, years * 12) : null;
}

/** Orsaken när ett dokument dras in. */
export const withdrawSchema = z.object({ reason: z.string().trim().min(3, "errWithdrawReason").max(1000, "errWithdrawReason") });

/**
 * Nivån Utökad: går versionen att registrera direkt, utan fyra ögon? Bara för externa dokument, och bara av
 * en ansvarig: ingen i företaget godkänner en standard.
 */
export function directVersion(extended: boolean, doc: { external: boolean }, isAdmin: boolean): "ok" | "four-eyes" | "admin" {
  if (!extended) return "ok";
  if (!doc.external) return "four-eyes";
  return isAdmin ? "ok" : "admin";
}

export const versionSchema = z.object({
  version: z.string().trim().min(1, "errVersion").max(20, "errVersion"),
  signedAt: z.string().trim().refine(isIsoDate, "errSigned"),
  validMonths: z.coerce.number().int().refine((n) => (VALIDITY_MONTHS as readonly number[]).includes(n), "errValid"),
});

export const nameSchema = z.string().trim().min(1, "errName").max(80, "errName");

type ErrorKey = Extract<keyof DocMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: DocMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errTitle;
}

export { formObject } from "@/core/form";

// --- Nivån Utökad (docs/dokument.md): fyra ögon. En ny version är först ett utkast, lämnas till granskning,
// och blir gällande när en annan ansvarig har godkänt den. ---

export const STAGES = ["draft", "review", "scheduled", "approved"] as const;
export type Stage = (typeof STAGES)[number];

/** Den gällande versionen: godkänd och inte ersatt. Används i alla frågor mot databasen. */
export const CURRENT = { obsoleteAt: null, stage: "approved" } as const;

/** Är versionen den gällande? */
export const isCurrent = (v: { obsoleteAt: Date | null; stage: string }) => v.obsoleteAt === null && v.stage === "approved";
/** Väntar versionen på att bli godkänd (utkast eller på granskning)? */
export const isPending = (v: { stage: string }) => v.stage === "draft" || v.stage === "review";
/** Godkänd, men gäller först från ett senare datum? Den förra versionen gäller till dess. */
export const isScheduled = (v: { stage: string }) => v.stage === "scheduled";
/** En version på väg: den väntar på att godkännas, eller på sin dag. Högst en per dokument. */
export const isUpcoming = (v: { stage: string }) => isPending(v) || isScheduled(v);

export function stageLabel(stage: string, m: DocMessages): string {
  return ({ draft: m.stageDraft, review: m.stageReview, scheduled: m.stageScheduled, approved: m.stageApproved } as Record<string, string>)[stage] ?? "";
}

/** Utkastet till en ny version: numret, giltighetstiden, varför den görs och vad som är ändrat. */
export const draftSchema = z.object({
  version: z.string().trim().min(1, "errVersion").max(20, "errVersion"),
  validMonths: z.coerce.number().int().refine((n) => (VALIDITY_MONTHS as readonly number[]).includes(n), "errValid"),
  reason: z.string().trim().min(3, "errReason").max(1000, "errReason"),
  changes: z.string().trim().max(2000).default(""),
  /** Dagen versionen ska börja gälla. Tom: dagen den godkänns. */
  validFrom: z.string().trim().refine((v) => v === "" || isIsoDate(v), "errValidFrom").default(""),
});

/** Dagen versionen börjar gälla: den önskade, men aldrig före dagen den godkänns. */
export function effectiveDay(wanted: string, approvedOn: string): string {
  return wanted > approvedOn ? wanted : approvedOn;
}

/** Ska personen läsa dokumentet? Utan utvalda läsare ska alla som arbetar på enheten det. */
export function isReader(readers: string[], userId: string): boolean {
  return readers.length === 0 || readers.includes(userId);
}

/** Granskaren skickar tillbaka utkastet, med en rad om varför. */
export const returnSchema = z.object({ note: z.string().trim().min(3, "errReturnNote").max(1000, "errReturnNote") });

/**
 * Får personen godkänna versionen? Bara en ansvarig, och aldrig den som skrev den: det är hela poängen med
 * fyra ögon.
 */
export function canApprove(user: { id: string; isAdmin: boolean }, version: { stage: string; createdById: string | null }): boolean {
  return user.isAdmin && version.stage === "review" && version.createdById !== user.id;
}

/** "Tills vidare", "3 år". */
export function keepLabel(years: number, m: DocMessages): string {
  return years > 0 ? fmt(m.years, { n: years }) : m.keepForever;
}
