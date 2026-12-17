"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser, type Db } from "@/core/audit";
import { fromIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formObject } from "@/core/form";
import { parseDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { isExtended } from "@/core/levels";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { referencesFor, subjectsFor } from "@/modules/hook-registry";
import type { SubjectRef } from "@/modules/hooks";
import { MODULES } from "@/modules/registry";
import { reportSorts, sortByKey } from "@/modules/reports/content-for";
import { messages } from "@/modules/reports/messages";
import { createReport, readPhotos, setTodo, withRetry } from "@/modules/reports/report-write";
import { baseUrl } from "@/core/base-url";
import { createFixLink, removeFixLink } from "@/modules/reports/fix-link";
import { actionSchema, AV_NEEDS, avSchema, classifySchema, cleanWhys, closeSchema, dismissSchema, dueFor, followUpDay, followUpDaysSchema, followUpSchema, investigationSchema, isInvestigated, rootCause, SERIOUS_TYPES, complaintSchema, firstError, fixSchema, parseSubject, reportSchema, takeSchema, todoState, type Status } from "@/modules/reports/rules";
import { reportSettings } from "@/modules/reports/store";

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

/**
 * Det ärendet gäller i en annan modul (t.ex. en leverantör), som formuläret skickade det. Namnet kommer
 * från den modulen, aldrig från webbläsaren, och bara det som en påslagen modul erbjuder går att välja.
 * Null = inget valt. "gone" = det valda finns inte (längre).
 */
async function subjectFrom(user: Awaited<ReturnType<typeof writer>>["user"], form: FormData): Promise<SubjectRef | null | "gone"> {
  const picked = parseSubject(form.getAll("subject").find((v) => v !== "") ?? "");
  if (picked === null) return null;
  if (picked === "bad") return "gone";
  const groups = await withUnit(user.unitId, () => subjectsFor(user, "reports", user.lang));
  const item = groups.find((g) => g.kind === picked.kind)?.items.find((i) => i.id === picked.id);
  return item ? { kind: picked.kind, id: item.id, name: item.name } : "gone";
}

/** Ett ärende som läggs in i appen, av någon som är inloggad: en avvikelse eller en kundreklamation. */
export async function createInApp(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const parsed = reportSchema.safeParse({ text: form.get("text"), placeId: form.get("placeId") ?? "", sort: form.get("sort") ?? "" });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const isComplaint = form.get("kind") === "complaint";
  // En av paketets sorter, t.ex. en barnolycka. Den måste finnas i företagets paket.
  const sort = !isComplaint && parsed.data.sort ? reportSorts(user.pack).find((x) => x.key === parsed.data.sort) : undefined;
  if (!isComplaint && parsed.data.sort && !sort) return { error: m.errSort };
  const complaint = isComplaint ? complaintSchema.safeParse({ customer: form.get("customer"), orderNo: form.get("orderNo") ?? "" }) : null;
  if (complaint && !complaint.success) return { error: firstError(complaint.error, m) };
  const extra = complaint?.success ? { kind: "complaint" as const, ...complaint.data } : sort ? { kind: sort.key } : {};
  const photos = sort && !sort.photos ? [] : await readPhotos(form.getAll("photo"));
  if (typeof photos === "string") return { error: m[photos] };
  const subject = await subjectFrom(user, form);
  if (subject === "gone") return { error: m.errSubject };
  const place = parsed.data.placeId ? await withUnit(user.unitId, () => prisma.place.findFirst({ where: { id: parsed.data.placeId }, select: { id: true, name: true } })) : null;
  const report = await withRetry(() => asUser(user, (db) => createReport(db, { text: parsed.data.text, reporterName: user.name, source: "app", place, photos, subject, ...extra })));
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
  const { user, m } = await writer();
  const parsed = takeSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  // Med nivån Utökad ska ett nytt ärende klassas (classifyReport): här byts bara den ansvariga.
  return step(id, isExtended(user, "reports") ? ["ONGOING"] : ["NEW", "ONGOING"], async (db) => {
    const responsibleId = await activeUser(db, parsed.data.responsibleId);
    return responsibleId ? { status: "ONGOING", responsibleId } : m.errResponsible;
  });
}

/**
 * Nivån Utökad: klassa ärendet med typ av händelse och allvarlighet. Ett nytt ärende går till Pågår och får
 * en ansvarig. Dagen då ärendet ska vara klart räknas från den första klassningen. En typ som ska anmälas till
 * Arbetsmiljöverket besvarar den frågan, om den inte redan är besvarad.
 */
export async function classifyReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  if (!isExtended(user, "reports")) return { error: m.errNotExtended };
  const parsed = classifySchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const d = parsed.data;
  const result = await asUser(user, async (db) => {
    const report = await db.report.findFirst({ where: { id }, select: { status: true, kind: true, classifiedAt: true, serious: true, responsibleId: true } });
    if (!report || report.status === "DONE") return m.errStep;
    const isNew = report.status === "NEW";
    const responsibleId = isNew || d.responsibleId ? await activeUser(db, d.responsibleId) : report.responsibleId;
    if (isNew && !responsibleId) return m.errResponsible;
    const now = new Date();
    const classifiedAt = report.classifiedAt ?? now;
    const n = await db.report.updateMany({
      where: { id, status: report.status },
      data: {
        eventType: d.eventType, severity: d.severity, classifiedAt, dueDate: fromIso(dueFor(d.severity, todayIso(classifiedAt))),
        ...(isNew ? { status: "ONGOING" } : {}),
        ...(responsibleId ? { responsibleId } : {}),
        ...(SERIOUS_TYPES.includes(d.eventType) && report.serious === null && report.kind !== "complaint" ? { serious: true } : {}),
      },
    });
    return n.count;
  });
  if (typeof result === "string") return { error: result };
  if (result === 0) return { error: m.errStep };
  changed();
  return { error: null, done: Date.now() };
}

/** Nivån Utökad: avfärda något som inte var en avvikelse. Ärendet stängs utan åtgärd, med en orsak. Bara den ansvariga. */
export async function dismissReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  if (!isExtended(user, "reports")) return { error: m.errNotExtended };
  const parsed = dismissSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const now = new Date();
  return step(id, ["NEW", "ONGOING", "VERIFY"], async () => ({ status: "DONE", dismissedAt: now, dismissReason: parsed.data.reason, closedById: user.id, closedAt: now }));
}

/** Åtgärdat: grundorsak och vad som gjordes krävs här. Ärendet väntar sedan på kontroll. */
export async function fixReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  if (isExtended(user, "reports")) return fixExtended(id, user, m, form);
  const parsed = fixSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  // Med nivån Utökad klassas ärendet först.
  return step(id, isExtended(user, "reports") ? ["ONGOING"] : ["NEW", "ONGOING"], async () => ({ status: "VERIFY", cause: parsed.data.cause, fix: parsed.data.fix, fixedById: user.id, fixedAt: new Date() }));
}

/**
 * Nivån Utökad: koppla ärendet till något i en annan modul, t.ex. en risk i riskregistret. Namnet kommer från
 * den modulen, aldrig från webbläsaren. Tomt val tar bort kopplingen.
 */
export async function setReference(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  if (!isExtended(user, "reports")) return { error: m.errNotExtended };
  const picked = parseSubject(form.get("ref") ?? "");
  if (picked === "bad") return { error: m.errRef };
  let data = { refKind: "", refId: "", refName: "" };
  if (picked) {
    const groups = await withUnit(user.unitId, () => referencesFor(user, "reports", user.lang));
    const item = groups.find((g) => g.kind === picked.kind)?.items.find((i) => i.id === picked.id);
    if (!item) return { error: m.errRef };
    data = { refKind: picked.kind, refId: item.id, refName: item.name };
  }
  const n = await asUser(user, (db) => db.report.updateMany({ where: { id }, data }));
  if (n.count === 0) return { error: m.errNotFound };
  changed();
  return { error: null, done: Date.now() };
}

type Writer = Awaited<ReturnType<typeof writer>>;

/** Utredningen som formuläret skickade den: svaren på Varför? och sortens orsak. Ett fel är en text. */
function investigationFrom(form: FormData, m: Writer["m"]): { whys: string[]; causeCategory: string } | string {
  const whys = cleanWhys(form.getAll("why"));
  if (whys.length === 0) return m.errWhy;
  const parsed = investigationSchema.safeParse({ causeCategory: form.get("causeCategory") ?? "" });
  return parsed.success ? { whys, causeCategory: parsed.data.causeCategory } : firstError(parsed.error, m);
}

/**
 * Nivån Utökad: utredningen (Varför? upp till fem gånger, och sortens orsak) och vad som gjordes. Ärendet
 * väntar sedan på uppföljning, och får dagen då någon ska se om åtgärden fungerade.
 */
async function fixExtended(id: string, user: Writer["user"], m: Writer["m"], form: FormData): Promise<FormState> {
  const found = investigationFrom(form, m);
  if (typeof found === "string") return { error: found };
  const fix = String(form.get("fix") ?? "").trim().slice(0, 2000);
  if (!fix) return { error: m.errFix };
  const { followUpDays } = await withUnit(user.unitId, () => reportSettings());
  const now = new Date();
  return step(id, ["ONGOING"], async (db) => {
    // Ett ärende som inte är klassat utreds inte.
    if (!(await db.report.findFirst({ where: { id, eventType: { not: "" } }, select: { id: true } }))) return m.errClassifyFirst;
    return { status: "VERIFY", ...found, cause: rootCause(found.whys), fix, fixedById: user.id, fixedAt: now, followUpAt: fromIso(followUpDay(todayIso(now), followUpDays)) };
  });
}

/**
 * Nivån Utökad: spara utredningen utan att ärendet byter läge. För ett ärende som åtgärdades via en länk
 * innan det hann utredas, eller för att rätta utredningen.
 */
export async function investigateReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  if (!isExtended(user, "reports")) return { error: m.errNotExtended };
  const found = investigationFrom(form, m);
  if (typeof found === "string") return { error: found };
  return step(id, ["ONGOING", "VERIFY"], async () => ({ ...found, cause: rootCause(found.whys) }));
}

/**
 * Nivån Utökad: uppföljningen. Fungerade åtgärden? Ja stänger ärendet, med samma krav som annars. Nej skickar
 * det tillbaka till utredning, med en rad om vad som inte blev bra.
 */
export async function followUpReport(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  if (!isExtended(user, "reports")) return { error: m.errNotExtended };
  const parsed = followUpSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if (parsed.data.worked === "yes") {
    const done = new FormData();
    done.set("verifyNote", parsed.data.note);
    return closeReport(id, prev, done);
  }
  if (!parsed.data.note) return { error: m.errFollowUpNote };
  const report = await withUnit(user.unitId, () => prisma.report.findFirst({ where: { id }, select: { followUpTries: true } }));
  if (!report) return { error: m.errNotFound };
  return step(id, ["VERIFY"], async () => ({ status: "ONGOING", followUpNote: parsed.data.note, followUpTries: report.followUpTries + 1, followUpAt: null }));
}

/**
 * Kontrollerat: ärendet stängs. Grundorsaken krävs senast nu (den kan saknas när någon åtgärdade via en
 * länk). Har företaget valt det ska en annan person än den som åtgärdade stänga.
 */
export async function closeReport(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const parsed = closeSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: m.errCause };
  const { report, settings } = await withUnit(user.unitId, async () => ({
    report: await prisma.report.findFirst({ where: { id }, select: { cause: true, fixedById: true, kind: true, todoDone: true, eventType: true, whys: true, causeCategory: true } }),
    settings: await reportSettings(),
  }));
  if (!report) return { error: m.errNotFound };
  if (settings.verifyByOther && report.fixedById === user.id) return { error: m.errSamePerson };
  // Med nivån Utökad stängs inget som inte är klassat (t.ex. ett ärende som åtgärdades via en länk).
  if (isExtended(user, "reports") && !report.eventType) return { error: m.errClassifyFirst };
  // ... och inget som inte är utrett.
  if (isExtended(user, "reports") && !isInvestigated(report)) return { error: m.errInvestigateFirst };
  if (!report.cause && !parsed.data.cause) return { error: m.errCause };
  // Sortens Att göra (t.ex. att vårdnadshavarna har fått veta) ska vara avbockat innan ärendet stängs.
  if (!todoState(sortByKey(report.kind)?.todo ?? [], report.todoDone).complete) return { error: m.errTodo };
  return step(id, ["VERIFY"], async () => ({ status: "DONE", verifyNote: parsed.data.verifyNote, ...(parsed.data.cause ? { cause: parsed.data.cause } : {}), closedById: user.id, closedAt: new Date() }));
}

export type LinkState = { error?: string; link?: string };

/** En engångslänk till den som åtgärdar, t.ex. en hantverkare utan inloggning. Länken visas bara nu. */
export async function makeFixLink(id: string, _prev: LinkState): Promise<LinkState> {
  const { user, m } = await writer();
  const token = await asUser(user, (db) => createFixLink(db, id));
  if (!token) return { error: m.errStep };
  changed();
  return { link: `${await baseUrl()}/fix/${token}` };
}

export async function dropFixLink(id: string): Promise<void> {
  const { user } = await writer();
  await asUser(user, (db) => removeFixLink(db, id));
  changed();
}

/** Enhetens inställningar för avvikelser. Bara den ansvariga. */
export async function saveSettings(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  const verifyByOther = form.get("verifyByOther") === "1";
  // Dagarna till uppföljningen finns bara i formuläret med nivån Utökad. Annars lämnas de som de är.
  const raw = form.get("followUpDays");
  const days = raw === null ? null : followUpDaysSchema.safeParse(raw);
  if (days && !days.success) return { error: m.errFollowUpDays };
  const data = { verifyByOther, ...(days ? { followUpDays: days.data } : {}) };
  await asUser(user, async (db) => {
    const row = await db.reportSettings.findFirst({ select: { id: true } });
    if (row) await db.reportSettings.update({ where: { id: row.id }, data });
    else await db.reportSettings.create({ data });
  });
  changed();
  return { error: null, done: Date.now() };
}

/** Öppna igen: tillbaka till Pågår. Det som skrevs om orsak och åtgärd står kvar och går att ändra. */
export async function reopenReport(id: string): Promise<string | null> {
  return (await step(id, ["VERIFY", "DONE"], async () => ({ status: "ONGOING", closedById: null, closedAt: null, dismissedAt: null, dismissReason: "" }))).error;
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

/** Vad ärendet gäller i en annan modul, t.ex. vilken leverantör. Tomt val tar bort kopplingen. */
export async function setSubject(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const subject = await subjectFrom(user, form);
  if (subject === "gone") return { error: m.errSubject };
  const data = { subjectKind: subject?.kind ?? "", subjectId: subject?.id ?? "", subjectName: subject?.name ?? "" };
  // Det som inte har ändrats sparas inte om: varje sparning ger en rad i ändringsloggen.
  const n = await asUser(user, (db) => db.report.updateMany({ where: { id: String(id).slice(0, 40), NOT: data }, data }));
  if (n.count === 0 && !(await withUnit(user.unitId, () => prisma.report.findFirst({ where: { id: String(id).slice(0, 40) }, select: { id: true } })))) return { error: m.errNotFound };
  changed();
  return { error: null, done: Date.now() };
}

/**
 * Arbetsmiljöverket: var det allvarligt? `null` betyder att det ska bedömas igen. Ändras bedömningen tas en
 * anmälan bort. Gäller avvikelser, inte kundreklamationer, och bara när modulen Arbetsmiljö är på.
 */
export async function assessSerious(id: string, serious: boolean | null): Promise<void> {
  const { user } = await writer();
  if (!isModuleOn(MODULES, user, AV_NEEDS) || (serious !== null && typeof serious !== "boolean")) return;
  await asUser(user, (db) => db.report.updateMany({ where: { id: String(id).slice(0, 40), kind: { not: "complaint" } }, data: serious === true ? { serious } : { serious, avReportedAt: null, avReference: "" } }));
  revalidatePath("/", "layout");
}

/** Anmäld till Arbetsmiljöverket: dagen och deras ärendenummer. Bara för det som är bedömt som allvarligt. */
export async function markAvReported(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  if (!isModuleOn(MODULES, user, AV_NEEDS)) return { error: m.errNotFound };
  const parsed = avSchema(todayIso()).safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const n = await asUser(user, (db) => db.report.updateMany({ where: { id: String(id).slice(0, 40), serious: true }, data: { avReportedAt: fromIso(parsed.data.reportedAt), avReference: parsed.data.reference } }));
  if (n.count === 0) return { error: m.errNotFound };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Bockar av eller ur en punkt under Att göra på ett ärende. Alla som kan skriva. */
export async function toggleTodo(id: string, key: string, done: boolean): Promise<void> {
  const { user } = await writer();
  await asUser(user, async (db) => {
    const report = await db.report.findFirst({ where: { id: String(id).slice(0, 40) }, select: { id: true, kind: true } });
    if (report) await setTodo(db, report.id, (sortByKey(report.kind)?.todo ?? []).map((t) => t.key), String(key).slice(0, 60), done);
  });
  changed();
}
