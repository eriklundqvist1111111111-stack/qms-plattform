"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser, type Db } from "@/core/audit";
import { prisma } from "@/core/db";
import { formObject } from "@/core/form";
import { parseDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/reports/messages";
import { createReport, readPhotos, withRetry } from "@/modules/reports/report-write";
import { actionSchema, closeSchema, firstError, fixSchema, reportSchema, takeSchema, type Status } from "@/modules/reports/rules";

export type FormState = { error: string | null; done?: number };

/** Den inloggade (med skrivrätt) och modulens texter på företagets språk. Stoppar om modulen är avstängd. */
async function writer(opts: { admin?: boolean } = {}) {
  const user = await requireModule("reports", opts.admin ? { admin: true } : { write: true });
  return { user, m: messages[user.lang] };
}

/** En aktiv användare på enheten, eller null (spärren gör att andras inte hittas). */
async function activeUser(db: Db, id: string): Promise<string | null> {
  if (!id) return null;
  return (await db.user.findFirst({ where: { id, active: true }, select: { id: true } }))?.id ?? null;
}

function changed() {
  revalidatePath("/", "layout");
}

/** Ett ärende som läggs in i appen, av någon som är inloggad. */
export async function createInApp(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const parsed = reportSchema.safeParse({ text: form.get("text"), placeId: form.get("placeId") ?? "" });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const photos = await readPhotos(form.getAll("photo"));
  if (typeof photos === "string") return { error: m[photos] };
  const place = parsed.data.placeId ? await withUnit(user.unitId, () => prisma.place.findFirst({ where: { id: parsed.data.placeId }, select: { id: true, name: true } })) : null;
  const report = await withRetry(() => asUser(user, (db) => createReport(db, { text: parsed.data.text, reporterName: user.name, source: "app", place, photos })));
  changed();
  redirect(`/reports/${report.id}`);
}

/**
 * Ett steg i ärendet. `from` är lägena steget får tas från: har någon annan hunnit före ändras inget, och
 * den som tryckte får veta det.
 */
async function step(id: string, from: Status[], data: (db: Db) => Promise<Record<string, unknown> | string>): Promise<FormState> {
  const { user, m } = await writer();
  const result = await asUser(user, async (db) => {
    const fields = await data(db);
    if (typeof fields === "string") return fields;
    return (await db.report.updateMany({ where: { id, status: { in: from } }, data: fields })).count;
  });
  if (typeof result === "string") return { error: result };
  if (result === 0) return { error: m.errStep };
  changed();
  return { error: null, done: Date.now() };
}

/** Ta hand om: välj ansvarig. Ett nytt ärende går till Pågår; på ett som pågår byts bara den ansvariga. */
export async function takeReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { m } = await writer();
  const parsed = takeSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  return step(id, ["NEW", "ONGOING"], async (db) => {
    const responsibleId = await activeUser(db, parsed.data.responsibleId);
    return responsibleId ? { status: "ONGOING", responsibleId } : m.errResponsible;
  });
}

/** Åtgärdat: grundorsak och vad som gjordes krävs här. Ärendet väntar sedan på kontroll. */
export async function fixReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const parsed = fixSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  return step(id, ["NEW", "ONGOING"], async () => ({ status: "VERIFY", cause: parsed.data.cause, fix: parsed.data.fix, fixedById: user.id, fixedAt: new Date() }));
}

/** Kontrollerat: ärendet stängs. */
export async function closeReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user } = await writer();
  const parsed = closeSchema.safeParse(formObject(form));
  return step(id, ["VERIFY"], async () => ({ status: "DONE", verifyNote: parsed.success ? parsed.data.verifyNote : "", closedById: user.id, closedAt: new Date() }));
}

/** Öppna igen: tillbaka till Pågår. Det som skrevs om orsak och åtgärd står kvar och går att ändra. */
export async function reopenReport(id: string): Promise<string | null> {
  return (await step(id, ["VERIFY", "DONE"], async () => ({ status: "ONGOING", closedById: null, closedAt: null }))).error;
}

/** En åtgärd i handlingsplanen, kopplad till ärendet. */
export async function addReportAction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const parsed = actionSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const ok = await asUser(user, async (db) => {
    const report = await db.report.findFirst({ where: { id }, select: { number: true } });
    if (!report) return false;
    await db.action.create({
      data: { title: parsed.data.title, why: fmt(m.actionWhy, { n: report.number }), source: "reports", sourceKey: id, responsibleId: await activeUser(db, parsed.data.responsibleId), dueDate: parseDay(parsed.data.dueDate) },
    });
    return true;
  });
  if (!ok) return { error: m.errNotFound };
  changed();
  return { error: null, done: Date.now() };
}

/**
 * Tar bort ett ärende med sina bilder, t.ex. något som skickats in av misstag. Bara den ansvariga.
 * Åtgärderna som lades i handlingsplanen från ärendet följer med: de går inte att ta bort därifrån, och
 * ska inte bli kvar utan sitt ärende.
 */
export async function deleteReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  if (form.get("confirm") !== "1") return { error: m.errConfirm };
  const n = await asUser(user, async (db) => {
    await db.reportPhoto.deleteMany({ where: { reportId: id } });
    const n = (await db.report.deleteMany({ where: { id } })).count;
    if (n) await db.action.deleteMany({ where: { source: "reports", sourceKey: id } });
    return n;
  });
  if (n === 0) return { error: m.errNotFound };
  changed();
  redirect("/reports");
}
