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
