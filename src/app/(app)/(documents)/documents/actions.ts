"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser, type Db } from "@/core/audit";
import { addMonths, fromIso, toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { fmt } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/documents/messages";
import { compareVersions, documentSchema, firstError, formObject, nameSchema, versionSchema, warnDaysSchema } from "@/modules/documents/rules";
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
  await asUser(user, async (db) => {
    await db.documentVersion.deleteMany({ where: { documentId: id } });
    await db.document.deleteMany({ where: { id } });
  });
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

/** Hur många dagar i förväg något visas som Snart. Gäller enheten. */
export async function saveWarnDays(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  const days = warnDaysSchema.safeParse(form.get("warnDays"));
  if (!days.success) return { error: firstError(days.error, m) };
  // Enheten är en gemensam tabell: den pekas ut med den inloggades egen enhet.
  await asUser(user, (db) => db.unit.update({ where: { id: user.unitId }, data: { warnDays: days.data } }));
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}
