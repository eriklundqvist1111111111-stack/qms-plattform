"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser, type Db } from "@/core/audit";
import { addMonths, fromIso, toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { fmt } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { fileStore } from "@/core/files";
import { acknowledge, acknowledgeFor, removeAck, setMustRead, setReaders } from "@/modules/documents/acks";
import { approveVersion, createDraft, returnDraft, submitDraft, updateDraft, withdrawDraft } from "@/modules/documents/approval";
import { withTrash } from "@/core/trash";
import { trashDocument } from "@/modules/documents/trash";
import { attachFile, detachFile, filesOfDocument, ownUploadPath, removeStray, versionForUpload } from "@/modules/documents/files";
import { releaseFiles } from "@/core/stored-file-rows";
import { messages } from "@/modules/documents/messages";
import { keepYears, purgeExpired, restoreDoc, setKeepYears, withdrawDoc } from "@/modules/documents/lifecycle";
import { compareVersions, CURRENT, directVersion, documentSchema, draftSchema, KEEP_YEARS, returnSchema, withdrawSchema, firstError, formObject, nameSchema, versionSchema } from "@/modules/documents/rules";
import { requireUser } from "@/core/auth";
import { isExtended } from "@/core/levels";
import { checkSignature } from "@/core/sign";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Den inloggade (med skrivrätt) och modulens texter på företagets språk. Stoppar om modulen är avstängd. */
async function writer(opts: { admin?: boolean } = {}) {
  const user = await requireModule("documents", opts.admin ? { admin: true } : { write: true });
  return { user, m: messages[user.lang] };
}

/** Området, typen och ägaren ska höra till enheten (spärren gör att andras inte hittas). */
async function checkRefs(db: Db, data: { areaId: string; typeId: string; ownerId: string }): Promise<"errArea" | "errType" | { ownerId: string | null }> {
  const [area, type, owner] = await Promise.all([
    db.documentArea.findFirst({ where: { id: data.areaId }, select: { id: true } }),
    db.documentType.findFirst({ where: { id: data.typeId }, select: { id: true } }),
    data.ownerId ? db.user.findFirst({ where: { id: data.ownerId, active: true }, select: { id: true } }) : null,
  ]);
  if (!area) return "errArea";
  if (!type) return "errType";
  return { ownerId: owner?.id ?? null };
}

/** Nytt dokument med sin första version. */
export async function createDocument(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const raw = formObject(form);
  const doc = documentSchema.safeParse(raw);
  if (!doc.success) return { error: firstError(doc.error, m) };
  const ver = versionSchema.safeParse(raw);
  if (!ver.success) return { error: firstError(ver.error, m) };
  const { version, signedAt, validMonths } = ver.data;
  // Nivån Utökad: också ett nytt dokuments första version är ett utkast, som en annan ansvarig godkänner.
  const extended = isExtended(user, "documents");
  // Ett externt dokument (en standard, en lag) finns bara med Utökad, läggs in av en ansvarig och får sin
  // version direkt: ingen i företaget godkänner det.
  const external = extended && doc.data.external;
  if (external && user.role !== "ADMIN") return { error: m.errExternalAdmin };
  let id: string | "errArea" | "errType";
  try {
    id = await asUser(user, async (db) => {
      const refs = await checkRefs(db, doc.data);
      if (typeof refs === "string") return refs;
      const created = await db.document.create({ data: { ...doc.data, external, issuer: external ? doc.data.issuer : "", ownerId: refs.ownerId } });
      if (extended && !external) await createDraft(db, created.id, { version, validMonths, reason: m.reasonNew, changes: "", validFrom: signedAt }, user);
      else await db.documentVersion.create({
        data: { documentId: created.id, version, validMonths, signedAt: fromIso(signedAt), reviewAt: fromIso(addMonths(signedAt, validMonths)), createdById: user.id },
      });
      return created.id;
    });
  } catch (e) {
    if (isUnique(e)) return { error: fmt(m.errCodeUsed, { code: doc.data.code }) };
    throw e;
  }
  if (id === "errArea" || id === "errType") return { error: m[id] };
  revalidatePath("/", "layout");
  redirect(`/documents/${id}`);
}

/** Ändrar dokumentets uppgifter (ID, titel, område, typ, ägare, plats). Versionerna följer med. */
export async function updateDocument(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const doc = documentSchema.safeParse(formObject(form));
  if (!doc.success) return { error: firstError(doc.error, m) };
  const now = await withUnit(user.unitId, () => prisma.document.findFirst({ where: { id }, select: { external: true, issuer: true, withdrawnAt: true } }));
  if (!now) return { error: m.errNotFound };
  if (now.withdrawnAt) return { error: m.errWithdrawn };
  // Bara en ansvarig, med nivån Utökad, ändrar om dokumentet är externt. Annars står det som det var.
  const mayExternal = isExtended(user, "documents") && user.role === "ADMIN";
  const external = mayExternal ? doc.data.external : now.external;
  const issuer = mayExternal ? (external ? doc.data.issuer : "") : now.issuer;
  try {
    const result = await asUser(user, async (db) => {
      const refs = await checkRefs(db, doc.data);
      if (typeof refs === "string") return refs;
      return (await db.document.updateMany({ where: { id }, data: { ...doc.data, external, issuer, ownerId: refs.ownerId } })).count;
    });
    if (result === "errArea" || result === "errType") return { error: m[result] };
    if (result === 0) return { error: m.errNotFound };
  } catch (e) {
    if (isUnique(e)) return { error: fmt(m.errCodeUsed, { code: doc.data.code }) };
    throw e;
  }
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/**
 * Får versionen registreras eller rättas direkt? Inte i ett indraget dokument, och med nivån Utökad bara i ett
 * externt dokument och av en ansvarig. Svarar med felet som text, eller null.
 */
async function directBlocked(user: Awaited<ReturnType<typeof writer>>["user"], documentId: string, m: Awaited<ReturnType<typeof writer>>["m"]): Promise<string | null> {
  const doc = await withUnit(user.unitId, () => prisma.document.findFirst({ where: { id: documentId }, select: { external: true, withdrawnAt: true } }));
  if (!doc) return m.errNotFound;
  if (doc.withdrawnAt) return m.errWithdrawn;
  const direct = directVersion(isExtended(user, "documents"), doc, user.role === "ADMIN");
  return direct === "four-eyes" ? m.extendedNoDirect : direct === "admin" ? m.errExternalAdmin : null;
}

/**
 * Ny version. Den gällande versionen blir ersatt från den nya versionens signerade datum och finns kvar i
 * historiken. Det nya numret ska vara högre och datumet får inte vara före den gällande versionens.
 */
export async function addVersion(documentId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const blocked = await directBlocked(user, documentId, m);
  if (blocked) return { error: blocked };
  const ver = versionSchema.safeParse(formObject(form));
  if (!ver.success) return { error: firstError(ver.error, m) };
  const { version, signedAt, validMonths } = ver.data;
  const current = await withUnit(user.unitId, () => prisma.documentVersion.findFirst({ where: { documentId, ...CURRENT }, orderBy: { signedAt: "desc" } }));
  if (!current) return { error: m.errNotFound };
  if (compareVersions(version, current.version) <= 0) return { error: fmt(m.errVersionLow, { v: current.version }) };
  if (signedAt < toIso(current.signedAt)) return { error: fmt(m.errSignedEarly, { date: toIso(current.signedAt), v: current.version }) };
  try {
    await asUser(user, async (db) => {
      await db.documentVersion.updateMany({ where: { id: current.id }, data: { obsoleteAt: fromIso(signedAt) } });
      await db.documentVersion.create({
        data: { documentId, version, validMonths, signedAt: fromIso(signedAt), reviewAt: fromIso(addMonths(signedAt, validMonths)), createdById: user.id },
      });
    });
  } catch (e) {
    if (isUnique(e)) return { error: fmt(m.errVersionUsed, { v: version }) };
    throw e;
  }
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Rättar den gällande versionen (fel nummer, datum eller giltighetstid). */
export async function correctVersion(documentId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const blocked = await directBlocked(user, documentId, m);
  if (blocked) return { error: blocked };
  const ver = versionSchema.safeParse(formObject(form));
  if (!ver.success) return { error: firstError(ver.error, m) };
  const { version, signedAt, validMonths } = ver.data;
  const versions = await withUnit(user.unitId, () => prisma.documentVersion.findMany({ where: { documentId, stage: "approved" }, orderBy: [{ signedAt: "desc" }, { createdAt: "desc" }] }));
  const current = versions.find((v) => !v.obsoleteAt);
  if (!current) return { error: m.errNotFound };
  const previous = versions.find((v) => v.obsoleteAt && v.id !== current.id);
  if (previous && compareVersions(version, previous.version) <= 0) return { error: fmt(m.errVersionLow, { v: previous.version }) };
  if (previous && signedAt < toIso(previous.signedAt)) return { error: fmt(m.errSignedEarly, { date: toIso(previous.signedAt), v: previous.version }) };
  try {
    await asUser(user, async (db) => {
      await db.documentVersion.updateMany({ where: { id: current.id }, data: { version, validMonths, signedAt: fromIso(signedAt), reviewAt: fromIso(addMonths(signedAt, validMonths)) } });
      // Den förra versionen blev ersatt när den här signerades.
      if (previous) await db.documentVersion.updateMany({ where: { id: previous.id }, data: { obsoleteAt: fromIso(signedAt) } });
    });
  } catch (e) {
    if (isUnique(e)) return { error: fmt(m.errVersionUsed, { v: version }) };
    throw e;
  }
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

// --- Nivån Utökad (docs/dokument.md): fyra ögon. ---

/** Den inloggade med nivån Utökad, eller ett fel. */
async function extendedWriter(opts: { admin?: boolean } = {}) {
  const w = await writer(opts);
  return isExtended(w.user, "documents") ? w : { ...w, error: w.m.errExtendedOnly };
}

const draftError = (res: string, m: Awaited<ReturnType<typeof writer>>["m"], version: string, current = ""): string =>
  res === "has-pending" ? m.errHasPending : res === "version-low" ? fmt(m.errVersionLow, { v: current }) : res === "version-used" ? fmt(m.errVersionUsed, { v: version }) : m.errNotFound;

/** Lösenordet som underskrift. Svarar med felet som text, eller null. */
async function signed(user: { accountId: string; email: string; isDemo: boolean }, form: FormData, m: Awaited<ReturnType<typeof writer>>["m"]): Promise<string | null> {
  const res = await checkSignature(user, String(form.get("password") ?? ""));
  return res === "ok" ? null : res === "locked" ? m.errPasswordLocked : m.errPassword;
}

/** Ett utkast till en ny version. Den gällande versionen ändras inte förrän utkastet är godkänt. */
export async function proposeVersion(documentId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter();
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const parsed = draftSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const current = await withUnit(user.unitId, () => prisma.documentVersion.findFirst({ where: { documentId, ...CURRENT }, select: { version: true } }));
  const res = await asUser(user, (db) => createDraft(db, documentId, parsed.data, user));
  if (res !== "ok") return { error: draftError(res, m, parsed.data.version, current?.version) };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Den som skrev ändrar sitt utkast. */
export async function saveDraft(versionId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter();
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const parsed = draftSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const version = await withUnit(user.unitId, () => prisma.documentVersion.findFirst({ where: { id: versionId }, select: { documentId: true } }));
  const current = version ? await withUnit(user.unitId, () => prisma.documentVersion.findFirst({ where: { documentId: version.documentId, ...CURRENT }, select: { version: true } })) : null;
  const res = await asUser(user, (db) => updateDraft(db, versionId, parsed.data, user));
  if (res !== "ok") return { error: res === "gone" ? m.errStage : draftError(res, m, parsed.data.version, current?.version) };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Den som skrev lämnar utkastet till granskning, och skriver under med sitt lösenord. */
export async function submitVersion(versionId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter();
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const wrong = await signed(user, form, m);
  if (wrong) return { error: wrong };
  if ((await asUser(user, (db) => submitDraft(db, versionId, user))) !== "ok") return { error: m.errStage };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** En annan ansvarig godkänner, med sitt lösenord. Versionen blir gällande i dag. */
export async function approveDocVersion(versionId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter({ admin: true });
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const wrong = await signed(user, form, m);
  if (wrong) return { error: wrong };
  const res = await asUser(user, (db) => approveVersion(db, versionId, user));
  if (res !== "ok") return { error: res === "own" ? m.errOwn : m.errStage };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Granskaren skickar tillbaka utkastet, med en rad om vad som behöver ändras. */
export async function returnVersion(versionId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter({ admin: true });
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const parsed = returnSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => returnDraft(db, versionId, parsed.data.note, user));
  if (res !== "ok") return { error: res === "own" ? m.errOwn : m.errStage };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Tar bort en version som väntar. Den som skrev den, eller en ansvarig. */
export async function withdrawVersion(versionId: string): Promise<void> {
  // Går även med nivån Enkel, så att ett utkast inte blir liggande om företaget byter tillbaka.
  const { user } = await writer();
  const version = await withUnit(user.unitId, () => prisma.documentVersion.findFirst({ where: { id: versionId }, select: { createdById: true, stage: true } }));
  if (!version || (version.createdById !== user.id && user.role !== "ADMIN")) return;
  // En version som redan är godkänd och väntar på sin dag tar bara en ansvarig bort.
  if (version.stage === "scheduled" && user.role !== "ADMIN") return;
  // Utkastets fil märks som raderad i registret, och ligger kvar i lagret (docs/fillagring.md).
  await asUser(user, async (db) => {
    const gone = await withdrawDraft(db, versionId, true);
    if (gone?.pathname) await releaseFiles(db, [gone.pathname], user.name);
  });
  revalidatePath("/", "layout");
}

/** Drar in ett dokument som inte längre används. En ansvarig, med en orsak och sitt lösenord. */
export async function withdrawDocument(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter({ admin: true });
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const parsed = withdrawSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const wrong = await signed(user, form, m);
  if (wrong) return { error: wrong };
  const res = await asUser(user, (db) => withdrawDoc(db, docId(id), parsed.data.reason, user));
  if (res !== "ok") return { error: res === "pending" ? m.errWithdrawPending : res === "already" ? m.errWithdrawn : m.errNotFound };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Tar tillbaka ett indraget dokument. Går även med nivån Enkel, så att inget blir liggande. */
export async function restoreDocument(id: string): Promise<void> {
  const { user } = await writer({ admin: true });
  await asUser(user, (db) => restoreDoc(db, docId(id)));
  revalidatePath("/", "layout");
}

/** Hur länge ersatta versioner och indragna dokument sparas. */
export async function saveKeepYears(_prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter({ admin: true });
  if ("error" in w) return { error: w.error };
  const years = Number(form.get("keepYears"));
  if (!(KEEP_YEARS as readonly number[]).includes(years)) return { error: w.m.errValid };
  await asUser(w.user, (db) => setKeepYears(db, years));
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Rensar det som har passerat sin tid: ersatta versioner och indragna dokument, med sina filer. */
export async function purgeDocuments(): Promise<void> {
  const w = await extendedWriter({ admin: true });
  if ("error" in w) return;
  const years = await withUnit(w.user.unitId, () => keepYears());
  await asUser(w.user, async (db) => releaseFiles(db, (await purgeExpired(db, years)).files, w.user.name));
  revalidatePath("/", "layout");
}

/** Tar bort ett dokument, t.ex. ett som lades in av misstag: det läggs i papperskorgen. Bara den ansvariga. */
export async function deleteDocument(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  const doc = await withUnit(user.unitId, () => prisma.document.findFirst({ where: { id }, select: { code: true } }));
  if (!doc) return { error: m.errNotFound };
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== doc.code) return { error: fmt(m.errConfirm, { code: doc.code }) };
  // Papperskorgen (docs/papperskorg.md): dokumentet ligger kvar i 30 dagar med versioner och filer.
  await asUser(user, (db) => trashDocument(db, String(id).slice(0, 40), user.name));
  revalidatePath("/", "layout");
  redirect("/documents");
}

type Kind = "area" | "type";

/** Nytt område eller ny typ. */
export async function addName(kind: Kind, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  const name = nameSchema.safeParse(form.get("name"));
  if (!name.success) return { error: firstError(name.error, m) };
  try {
    await asUser(user, (db) => (kind === "area" ? db.documentArea.create({ data: { name: name.data } }) : db.documentType.create({ data: { name: name.data } })));
  } catch (e) {
    if (isUnique(e)) return { error: m.errNameUsed };
    throw e;
  }
  revalidatePath("/documents", "layout");
  return { error: null, done: Date.now() };
}

/** Byter namn på ett område eller en typ. Dokumenten följer med. */
export async function renameName(kind: Kind, id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  const name = nameSchema.safeParse(form.get("name"));
  if (!name.success) return { error: firstError(name.error, m) };
  try {
    await asUser(user, (db) => (kind === "area" ? db.documentArea.updateMany({ where: { id }, data: { name: name.data } }) : db.documentType.updateMany({ where: { id }, data: { name: name.data } })));
  } catch (e) {
    if (isUnique(e)) return { error: m.errNameUsed };
    throw e;
  }
  revalidatePath("/documents", "layout");
  return { error: null, done: Date.now() };
}

/** Tar bort ett område eller en typ som inget dokument använder. */
export async function removeName(kind: Kind, id: string): Promise<string | null> {
  const { user, m } = await writer({ admin: true });
  const removed = await asUser(user, async (db) => {
    // Också ett dokument i papperskorgen använder sitt område och sin typ: det ska gå att återställa.
    const used = await withTrash(() => db.document.count({ where: kind === "area" ? { areaId: id } : { typeId: id } }));
    if (used) return false;
    await (kind === "area" ? db.documentArea.deleteMany({ where: { id } }) : db.documentType.deleteMany({ where: { id } }));
    return true;
  });
  revalidatePath("/documents", "layout");
  return removed ? null : m.errInUse;
}

/**
 * Kopplar en fil som just har laddats upp till en version (docs/dokument.md). Servern kontrollerar att filen
 * finns i lagringen, på en plats som hör till enheten och versionen. Svarar med en feltext, eller null.
 */
export async function attachUploaded(versionId: string, pathname: string, name: string): Promise<string | null> {
  const { user, m } = await writer();
  if (!user.fileUpload || user.isDemo || !fileStore()) return m.errFileOff;
  const vid = String(versionId).slice(0, 40);
  const path = String(pathname).slice(0, 400);
  // Platsen kommer från webbläsaren: inget tas bort ur lagringen som inte ligger under enhetens egen
  // mapp för just den här versionen (docs/sakerhet.md).
  if (!ownUploadPath(user.unitId, vid, path)) return m.errFileUpload;
  // Nivån Utökad: filen hör till utkastet.
  if (isExtended(user, "documents") && (await withUnit(user.unitId, () => versionForUpload(vid, true))) === "locked") {
    await withUnit(user.unitId, () => removeStray(path));
    return m.errFileLocked;
  }
  const res = await asUser(user, (db) => attachFile(db, user.unitId, user, vid, path, String(name).slice(0, 110)));
  if (res !== "ok") {
    // En fil som inte gick att koppla ska inte ligga kvar i lagringen (men aldrig en fil som redan är sparad).
    if (res !== "missing" && res !== "bad") await withUnit(user.unitId, () => removeStray(path));
    return res === "has-file" ? m.errFileHas : res === "gone" ? m.errNotFound : m.errFileUpload;
  }
  revalidatePath("/", "layout");
  return null;
}

/** Tar bort filen från en version. Alla som får arbeta i Dokument. */
export async function removeUploaded(fileId: string): Promise<void> {
  const { user } = await writer();
  const id = String(fileId).slice(0, 40);
  // Nivån Utökad: filen på en version som granskas eller är godkänd tas inte bort.
  if (isExtended(user, "documents")) {
    const file = await withUnit(user.unitId, () => prisma.documentFile.findFirst({ where: { id }, select: { version: { select: { stage: true, document: { select: { external: true } } } } } }));
    if (file && file.version.stage !== "draft" && !file.version.document.external) return;
  }
  await asUser(user, (db) => detachFile(db, id, user.name));
  revalidatePath("/", "layout");
}

/** Slår på eller av uppladdning av filer för företaget. Bara den ansvariga. */
export async function setFileUpload(on: boolean): Promise<string | null> {
  const { user, m } = await writer({ admin: true });
  if (user.isDemo) return m.uploadDemo;
  if (on && !fileStore()) return m.uploadNoStore;
  // Företaget är en gemensam tabell: det pekas ut med den inloggades eget företag.
  await asUser(user, (db) => db.company.update({ where: { id: user.companyId }, data: { fileUpload: on } }));
  revalidatePath("/", "layout");
  return null;
}

const docId = (id: string) => String(id).slice(0, 40);

/** Slår på eller av att personalen ska kvittera dokumentet. Bara den ansvariga. */
export async function mustRead(id: string, on: boolean): Promise<void> {
  const { user } = await writer({ admin: true });
  await asUser(user, (db) => setMustRead(db, docId(id), on));
  revalidatePath("/", "layout");
}

/**
 * Den inloggade kvitterar att hen har läst den gällande versionen. Alla som ser Dokument och inte är läsare:
 * också den som bara får se delen, eftersom det är just de som ska läsa. Svarar med en feltext, eller null.
 */
export async function acknowledgeDocument(id: string): Promise<string | null> {
  const user = await requireModule("documents");
  const real = await requireUser({ write: true });
  const res = await asUser(real, (db) => acknowledge(db, docId(id), real));
  revalidatePath("/", "layout");
  return res === "gone" ? messages[user.lang].errAckGone : null;
}

/** Skriver in en kvittens för någon utan inloggning. Den som får arbeta i Dokument. */
export async function addPaperAck(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (name.length < 2) return { error: m.errAckName };
  const res = await asUser(user, (db) => acknowledgeFor(db, docId(id), name, user.name));
  if (res !== "ok") return { error: res === "has" ? m.errAckHas : m.errAckGone };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Nivån Utökad: vilka som ska läsa dokumentet. Alla, eller utvalda personer. Bara den ansvariga. */
export async function saveReaders(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const w = await extendedWriter({ admin: true });
  if ("error" in w) return { error: w.error };
  const { user, m } = w;
  const some = form.get("who") === "some";
  const ids = some ? form.getAll("reader").map((v) => String(v).slice(0, 40)).slice(0, 500) : [];
  if (some && ids.length === 0) return { error: m.errReadersNone };
  if ((await asUser(user, (db) => setReaders(db, docId(id), ids))) !== "ok") return { error: m.errNotFound };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Tar bort en inskriven kvittens. Bara den ansvariga. */
export async function removePaperAck(ackId: string): Promise<void> {
  const { user } = await writer({ admin: true });
  await asUser(user, (db) => removeAck(db, docId(ackId)));
  revalidatePath("/", "layout");
}
