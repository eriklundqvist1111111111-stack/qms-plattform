/**
 * Ärendenas regler, som rena funktioner: stegen, vad som krävs för varje steg, och det som skickas in.
 * Hämtat från förskoleappen och avvikelse-appen.
 */
import { z } from "zod";
import { isIsoDate } from "@/core/dates";
import type { ReportMessages } from "./messages";

export const STATUSES = ["NEW", "ONGOING", "VERIFY", "DONE"] as const;
export type Status = (typeof STATUSES)[number];

export const MAX_PHOTOS = 3;
/** En bild är redan förminskad i mobilen (längsta sidan 1200 punkter), så gränsen nås sällan. */
export const PHOTO_MAX_BYTES = 1_500_000;
export const PHOTO_MAX_SIDE = 1200;
/** Fler rapporter än så via QR på tio minuter stoppas, så att koden inte kan användas för att fylla listan. */
export const MAX_QR_REPORTS_PER_10_MIN = 20;

export const KINDS = ["deviation", "complaint"] as const;
export type Kind = (typeof KINDS)[number];
/** Så länge gäller en engångslänk till den som åtgärdar. */
export const FIX_LINK_DAYS = 14;

/** Sorten som text. `short` är paketets namn på sorten, när ärendet har en av paketets sorter. */
export function kindLabel(kind: string, m: ReportMessages, short?: string): string {
  return kind === "complaint" ? m.kindComplaint : short || m.kindDeviation;
}

/** Hur många punkter under Att göra som är avbockade. Punkter som inte finns längre räknas inte. */
export function todoState(todo: { key: string }[], done: string[]): { done: number; total: number; complete: boolean } {
  const n = todo.filter((t) => done.includes(t.key)).length;
  return { done: n, total: todo.length, complete: n === todo.length };
}

export function statusLabel(status: Status, m: ReportMessages): string {
  return { NEW: m.statusNew, ONGOING: m.statusOngoing, VERIFY: m.statusVerify, DONE: m.statusDone }[status];
}

/** Färgen på läget. Nytt ska synas, klart ska vara lugnt. Ordet bär alltid betydelsen. */
export function statusTone(status: Status): "warn" | "brand" | "info" | "ok" {
  return ({ NEW: "warn", ONGOING: "brand", VERIFY: "info", DONE: "ok" } as const)[status];
}

/** Stegen som går att ta från ett läge. */
export type Step = "take" | "fix" | "close" | "reopen";
export function stepsFrom(status: Status): Step[] {
  if (status === "NEW") return ["take"];
  if (status === "ONGOING") return ["fix", "take"];
  if (status === "VERIFY") return ["close", "reopen"];
  return ["reopen"];
}

/** En kort rad av texten, för listor. */
export function excerpt(text: string, max = 90): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length <= max ? one : `${one.slice(0, max - 1).trimEnd()}…`;
}

/** Det som skickas in när något rapporteras. Felen är nycklar till modulens texter. */
export const reportSchema = z.object({
  text: z.string().trim().min(3, "errText").max(2000, "errText"),
  reporterName: z.string().trim().max(100).default(""),
  placeId: z.string().max(40).default(""),
  // Id som mobilen sätter, så att en omsändning inte blir två ärenden.
  clientId: z.string().regex(/^[0-9a-f-]{36}$/).optional(),
  // En av paketets sorter. Tomt = en vanlig avvikelse. Servern kontrollerar att sorten finns i paketet.
  sort: z.string().max(60).default(""),
});

/** Det ärendet gäller i en annan modul, som formuläret skickar det: "<modulens nyckel>:<id>". Null = inget valt. */
export function parseSubject(raw: unknown): { kind: string; id: string } | null | "bad" {
  if (raw === undefined || raw === null || raw === "") return null;
  const m = typeof raw === "string" ? /^([a-z]{2,30}):([a-z0-9]{1,40})$/.exec(raw) : null;
  return m ? { kind: m[1]!, id: m[2]! } : "bad";
}

/** En kundreklamation läggs in i appen och behöver veta vilken kund det gäller. */
export const complaintSchema = z.object({
  customer: z.string().trim().min(1, "errCustomer").max(200, "errCustomer"),
  orderNo: z.string().trim().max(100).default(""),
});

/** Det den som åtgärdar via en engångslänk skickar in. Grundorsaken är frivillig: den kan saknas för en utomstående. */
export const linkFixSchema = z.object({
  name: z.string().trim().min(2, "errFixerName").max(100, "errFixerName"),
  fix: z.string().trim().min(1, "errFix").max(2000, "errFix"),
  cause: z.string().trim().max(2000).default(""),
});

export const takeSchema = z.object({ responsibleId: z.string().min(1, "errResponsible").max(40, "errResponsible") });

/** Grundorsak och åtgärd krävs först här, när ärendet lämnas till kontroll. */
export const fixSchema = z.object({
  cause: z.string().trim().min(1, "errCause").max(2000, "errCause"),
  fix: z.string().trim().min(1, "errFix").max(2000, "errFix"),
});

/** Saknas grundorsaken (t.ex. när någon åtgärdade via en länk) skrivs den här, när ärendet stängs. */
export const closeSchema = z.object({ verifyNote: z.string().trim().max(2000).default(""), cause: z.string().trim().max(2000).default("") });

export const actionSchema = z.object({
  title: z.string().trim().min(1, "errActionTitle").max(200, "errActionTitle"),
  responsibleId: z.string().max(40).default(""),
  dueDate: z.string().trim().max(10).default(""),
});

type ErrorKey = Extract<keyof ReportMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: ReportMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errText;
}

// --- Arbetsmiljöverket (docs/avvikelser.md). Visas bara när modulen Arbetsmiljö är på. ---

/** Modulen som kopplingen hör ihop med. */
export const AV_NEEDS = "workenv";

export type AvState = "none" | "unassessed" | "serious" | "reported" | "not";

/**
 * Läget mot Arbetsmiljöverket: gäller inte (en kundreklamation), inte bedömt, allvarligt men inte anmält,
 * anmält, eller inte allvarligt.
 */
export function avState(r: { kind: string; serious: boolean | null; avReportedAt: Date | null }, applies = true): AvState {
  // `applies` är falskt för paketets sorter som inte anmäls dit, t.ex. ett barns olycka.
  if (r.kind === "complaint" || !applies) return "none";
  if (r.serious === null) return "unassessed";
  if (!r.serious) return "not";
  return r.avReportedAt ? "reported" : "serious";
}

/** Dagen då det anmäldes (inte i framtiden) och Arbetsmiljöverkets ärendenummer. */
export function avSchema(today: string) {
  return z.object({
    reportedAt: z.string().trim().refine((v) => isIsoDate(v) && v <= today, "errAvDate"),
    reference: z.string().trim().max(60).default(""),
  });
}

// --- Nivån Utökad (docs/avvikelser.md): klassning, dag då ärendet ska vara klart, och Avfärda. ---

/**
 * Typ av händelse: hur nära det var att någon skadades, så att en olycka aldrig blandas ihop med en
 * felparkering. Ordningen är den i listan, från det lindrigaste.
 */
export const EVENT_TYPES = ["deviation", "complaint", "observation", "incident", "serious_incident", "accident", "serious_accident"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type Severity = (typeof SEVERITIES)[number];

/** Så många dagar från klassningen har ärendet på sig, efter allvarlighet. */
export const SEVERITY_DAYS: Record<Severity, number> = { low: 30, medium: 14, high: 7, critical: 1 };

/** Typer som ska anmälas till Arbetsmiljöverket utan dröjsmål (3 kap. 3 a § arbetsmiljölagen). */
export const SERIOUS_TYPES: readonly EventType[] = ["serious_incident", "serious_accident"];

export function eventTypeLabel(type: string, m: ReportMessages): string {
  return ({ deviation: m.typeDeviation, complaint: m.typeComplaint, observation: m.typeObservation, incident: m.typeIncident, serious_incident: m.typeSeriousIncident, accident: m.typeAccident, serious_accident: m.typeSeriousAccident } as Record<string, string>)[type] ?? "";
}

export function severityLabel(severity: string, m: ReportMessages): string {
  return ({ low: m.sevLow, medium: m.sevMedium, high: m.sevHigh, critical: m.sevCritical } as Record<string, string>)[severity] ?? "";
}

/** Färgen på allvarligheten. Ordet bär alltid betydelsen. */
export function severityTone(severity: string): "neutral" | "info" | "warn" | "danger" {
  return ({ low: "neutral", medium: "info", high: "warn", critical: "danger" } as const)[severity as Severity] ?? "neutral";
}

/** Dagen ärendet ska vara klart: klassningens dag plus dagarna för allvarligheten. */
export function dueFor(severity: Severity, classifiedDay: string): string {
  const d = new Date(`${classifiedDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + SEVERITY_DAYS[severity]);
  return d.toISOString().slice(0, 10);
}

/** Ett öppet ärende vars dag har gått. */
export function isLate(r: { status: string; dueDate: Date | null }, today: string): boolean {
  return r.status !== "DONE" && r.dueDate !== null && r.dueDate.toISOString().slice(0, 10) < today;
}

/** Klassningen: typ av händelse och allvarlighet. Den ansvariga väljs samtidigt på ett nytt ärende. */
export const classifySchema = z.object({
  eventType: z.enum(EVENT_TYPES, "errEventType"),
  severity: z.enum(SEVERITIES, "errSeverity"),
  responsibleId: z.string().max(40).default(""),
});

/** Avfärda: stänga något som inte var en avvikelse, med en orsak. */
export const dismissSchema = z.object({ reason: z.string().trim().min(3, "errDismissReason").max(500, "errDismissReason") });

// --- Nivån Utökad, del 2: utredningen med "Varför?" fem gånger, orsakens sort, och uppföljningen. ---

export const MAX_WHYS = 5;

/** Sortens orsak. Gör att det går att se mönster: är det oftast rutinerna, eller utrustningen? */
export const CAUSE_CATEGORIES = ["knowledge", "routine", "equipment", "organisation", "environment", "external", "other"] as const;
export type CauseCategory = (typeof CAUSE_CATEGORIES)[number];

export function causeCategoryLabel(category: string, m: ReportMessages): string {
  return ({ knowledge: m.catKnowledge, routine: m.catRoutine, equipment: m.catEquipment, organisation: m.catOrganisation, environment: m.catEnvironment, external: m.catExternal, other: m.catOther } as Record<string, string>)[category] ?? "";
}

export const FOLLOW_UP_DAYS = 14;
export const FOLLOW_UP_MIN = 1;
export const FOLLOW_UP_MAX = 180;

/** Svaren på "Varför?" som de kom från formuläret: tomma tas bort, och högst fem sparas. */
export function cleanWhys(raw: unknown[]): string[] {
  return raw.map((v) => (typeof v === "string" ? v.trim() : "")).filter(Boolean).map((v) => v.slice(0, 500)).slice(0, MAX_WHYS);
}

/** Grundorsaken är det sista svaret: det man kom fram till. */
export const rootCause = (whys: string[]) => whys[whys.length - 1] ?? "";

/** Är ärendet utrett? Minst ett svar på Varför, och en sorts orsak. */
export function isInvestigated(r: { whys: string[]; causeCategory: string }): boolean {
  return r.whys.length > 0 && r.causeCategory !== "";
}

export const investigationSchema = z.object({ causeCategory: z.enum(CAUSE_CATEGORIES, "errCauseCategory") });

/** Dagen för uppföljningen: så många dagar efter att ärendet åtgärdades. */
export function followUpDay(fixedDay: string, days: number): string {
  const d = new Date(`${fixedDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Är det dags att följa upp? */
export function followUpDue(r: { status: string; followUpAt: Date | null }, today: string): boolean {
  return r.status === "VERIFY" && r.followUpAt !== null && r.followUpAt.toISOString().slice(0, 10) <= today;
}

/** Uppföljningen: fungerade åtgärden? Vid Nej krävs en rad om vad som inte blev bra. */
export const followUpSchema = z.object({ worked: z.enum(["yes", "no"], "errFollowUpChoice"), note: z.string().trim().max(2000).default("") });

export const followUpDaysSchema = z.coerce.number().int().min(FOLLOW_UP_MIN).max(FOLLOW_UP_MAX);

// --- Nivån Utökad, del 3: hänvisning till en annan modul (en risk), och liknande och återkommande ärenden. ---

/** Det som jämförs när två ärenden kan vara samma sak som händer igen. */
export type Comparable = { eventType: string; placeId: string | null; subjectKind: string; subjectId: string; refKind: string; refId: string; causeCategory: string };

/**
 * Liknar två ärenden varandra? Ja om de gäller samma sak (t.ex. samma leverantör) eller hänvisar till samma
 * risk, eller är samma typ av händelse och dessutom på samma plats eller med samma sorts orsak.
 */
export function isSimilar(a: Comparable, b: Comparable): boolean {
  if (a.subjectId && a.subjectKind === b.subjectKind && a.subjectId === b.subjectId) return true;
  if (a.refId && a.refKind === b.refKind && a.refId === b.refId) return true;
  if (!a.eventType || a.eventType !== b.eventType) return false;
  return (a.placeId !== null && a.placeId === b.placeId) || (a.causeCategory !== "" && a.causeCategory === b.causeCategory);
}

/** Så långt bakåt letar appen efter liknande ärenden. */
export const SIMILAR_MONTHS = 12;
/** Återkommande: minst så här många liknande ärenden, det här medräknat, inom så här många dagar. */
export const RECURRING_COUNT = 3;
export const RECURRING_DAYS = 90;

/** Är ärendet återkommande? `others`: när de liknande ärendena kom in. */
export function isRecurring(createdAt: Date, others: Date[]): boolean {
  const span = RECURRING_DAYS * 86_400_000;
  return others.filter((d) => Math.abs(d.getTime() - createdAt.getTime()) <= span).length + 1 >= RECURRING_COUNT;
}

/** Modulen som hänvisningen till riskregistret hör ihop med. */
export const REF_NEEDS = "risks";
