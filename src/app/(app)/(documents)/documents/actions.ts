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
import { acknowledge, acknowledgeFor, removeAck, setMustRead } from "@/modules/documents/acks";
import { attachFile, detachFile, filesOfDocument } from "@/modules/documents/files";
import { removeFile } from "@/core/files";
import { messages } from "@/modules/documents/messages";
import { compareVersions, documentSchema, firstError, formObject, nameSchema, versionSchema } from "@/modules/documents/rules";
import { requireUser } from "@/core/auth";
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
  let id: string | "errArea" | "errType";
  try {
    id = await asUser(user, async (db) => {
      const refs = await checkRefs(db, doc.data);
      if (typeof refs === "string") return refs;
      const created = await db.document.create({ data: { ...doc.data, ownerId: refs.ownerId } });
      await db.documentVersion.create({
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
  try {
    const result = await asUser(user, async (db) => {
      const refs = await checkRefs(db, doc.data);
      if (typeof refs === "string") return refs;
      return (await db.document.updateMany({ where: { id }, data: { ...doc.data, ownerId: refs.ownerId } })).count;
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
 * Ny version. Den gällande versionen blir ersatt från den nya versionens signerade datum och finns kvar i
 * historiken. Det nya numret ska vara högre och datumet får inte vara före den gällande versionens.
 */
export async function addVersion(documentId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const ver = versionSchema.safeParse(formObject(form));
  if (!ver.success) return { error: firstError(ver.error, m) };
  const { version, signedAt, validMonths } = ver.data;
  const current = await withUnit(user.unitId, () => prisma.documentVersion.findFirst({ where: { documentId, obsoleteAt: null }, orderBy: { signedAt: "desc" } }));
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
  const ver = versionSchema.safeParse(formObject(form));
  if (!ver.success) return { error: firstError(ver.error, m) };
  const { version, signedAt, validMonths } = ver.data;
  const versions = await withUnit(user.unitId, () => prisma.documentVersion.findMany({ where: { documentId }, orderBy: [{ signedAt: "desc" }, { createdAt: "desc" }] }));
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

/** Tar bort ett dokument med alla versioner, t.ex. ett som lades in av misstag. Bara den ansvariga. */
export async function deleteDocument(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  const doc = await withUnit(user.unitId, () => prisma.document.findFirst({ where: { id }, select: { code: true } }));
  if (!doc) return { error: m.errNotFound };
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== doc.code) return { error: fmt(m.errConfirm, { code: doc.code }) };
  const files = await asUser(user, async (db) => {
    // Filerna till dokumentets versioner ska bort ur fillagringen också.
    const paths = await filesOfDocument(db, id);
    await db.documentVersion.deleteMany({ where: { documentId: id } });
    await db.document.deleteMany({ where: { id } });
    return paths;
  });
  await Promise.all(files.map((p) => removeFile(p)));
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
    const used = await db.document.count({ where: kind === "area" ? { areaId: id } : { typeId: id } });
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
  const res = await asUser(user, (db) => attachFile(db, user.unitId, user, String(versionId).slice(0, 40), String(pathname).slice(0, 400), String(name).slice(0, 110)));
  if (res !== "ok") {
    // En fil som inte gick att koppla ska inte ligga kvar i lagringen.
    if (res !== "missing" && res !== "bad") await removeFile(String(pathname).slice(0, 400));
    return res === "has-file" ? m.errFileHas : res === "gone" ? m.errNotFound : m.errFileUpload;
  }
  revalidatePath("/", "layout");
  return null;
}

/** Tar bort filen från en version. Alla som får arbeta i Dokument. */
export async function removeUploaded(fileId: string): Promise<void> {
  const { user } = await writer();
  await asUser(user, (db) => detachFile(db, String(fileId).slice(0, 40)));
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

/** Tar bort en inskriven kvittens. Bara den ansvariga. */
export async function removePaperAck(ackId: string): Promise<void> {
  const { user } = await writer({ admin: true });
  await asUser(user, (db) => removeAck(db, docId(ackId)));
  revalidatePath("/", "layout");
}
