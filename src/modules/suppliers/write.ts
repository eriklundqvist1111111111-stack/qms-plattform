/**
 * Sparar i leverantörsregistret: leverantörerna, intygen och bedömningarna. Körs i en ändring (`asUser`)
 * för enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon kan använda det.
 */
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import { messages } from "./messages";
import { ACTION_DAYS, reviewSourceKey, SOURCE, verdictLabel, type CertInput, type ReviewInput, type SupplierInput } from "./rules";

/** Den som har kontakten måste vara en aktiv användare på enheten (spärren ser till att den är på enheten). */
async function ownerFor(db: Db, ownerId: string): Promise<string | null | "gone"> {
  if (!ownerId) return null;
  return (await db.user.findFirst({ where: { id: ownerId, active: true }, select: { id: true } }))?.id ?? "gone";
}

const fields = (input: SupplierInput, ownerId: string | null) => ({ name: input.name, supplies: input.supplies, contact: input.contact, phone: input.phone, email: input.email, note: input.note, critical: input.critical, ownerId });

export async function createSupplier(db: Db, input: SupplierInput): Promise<{ id: string } | "used" | "user"> {
  const ownerId = await ownerFor(db, input.ownerId);
  if (ownerId === "gone") return "user";
  // Namnet kontrolleras först: ett fel mitt i en ändring avbryter hela ändringen.
  if (await db.supplier.findFirst({ where: { name: { equals: input.name, mode: "insensitive" } }, select: { id: true } })) return "used";
  return db.supplier.create({ data: fields(input, ownerId), select: { id: true } });
}

export async function updateSupplier(db: Db, id: string, input: SupplierInput): Promise<"ok" | "used" | "user" | "gone"> {
  const ownerId = await ownerFor(db, input.ownerId);
  if (ownerId === "gone") return "user";
  const supplier = await db.supplier.findFirst({ where: { id } });
  if (!supplier) return "gone";
  if (await db.supplier.findFirst({ where: { id: { not: id }, name: { equals: input.name, mode: "insensitive" } }, select: { id: true } })) return "used";
  const next = fields(input, ownerId);
  // Det som inte har ändrats sparas inte om.
  if ((Object.keys(next) as (keyof typeof next)[]).every((k) => supplier[k] === next[k])) return "ok";
  await db.supplier.update({ where: { id }, data: next });
  if (supplier.name !== input.name) {
    // Namnet står också på intygen och bedömningarna, så att de går att läsa i ändringsloggen.
    await db.supplierCert.updateMany({ where: { supplierId: id }, data: { supplierName: input.name } });
    await db.supplierReview.updateMany({ where: { supplierId: id }, data: { supplierName: input.name } });
  }
  return "ok";
}

export async function setSupplierActive(db: Db, id: string, active: boolean): Promise<void> {
  await db.supplier.updateMany({ where: { id, active: !active }, data: { active } });
}

const certFields = (input: CertInput) => ({ name: input.name, expiresAt: input.expiresAt ? fromIso(input.expiresAt) : null, location: input.location });

export async function addCert(db: Db, supplierId: string, input: CertInput): Promise<{ id: string } | "gone"> {
  const supplier = await db.supplier.findFirst({ where: { id: supplierId, active: true }, select: { id: true, name: true } });
  if (!supplier) return "gone";
  return db.supplierCert.create({ data: { supplierId: supplier.id, supplierName: supplier.name, ...certFields(input) }, select: { id: true } });
}

/** Ändrar ett intyg, till exempel när det har förnyats. Det gamla datumet står kvar i ändringsloggen. */
export async function updateCert(db: Db, id: string, input: CertInput): Promise<"ok" | "gone"> {
  const cert = await db.supplierCert.findFirst({ where: { id } });
  if (!cert) return "gone";
  const next = certFields(input);
  const same = cert.name === next.name && cert.location === next.location && (cert.expiresAt?.getTime() ?? null) === (next.expiresAt?.getTime() ?? null);
  if (!same) await db.supplierCert.update({ where: { id }, data: next });
  return "ok";
}

/** Tar bort ett intyg som inte gäller längre eller lagts in fel. Det står kvar i ändringsloggen. */
export async function removeCert(db: Db, id: string): Promise<void> {
  await db.supplierCert.deleteMany({ where: { id } });
}

/**
 * Sparar en bedömning. Skrivs en åtgärd in hamnar den i handlingsplanen, med den som bedömde som ansvarig.
 */
export async function saveReview(db: Db, by: { id: string; name: string; lang: Lang }, supplierId: string, input: ReviewInput, now = new Date()): Promise<{ id: string } | "gone"> {
  const m = messages[by.lang];
  const supplier = await db.supplier.findFirst({ where: { id: supplierId, active: true }, select: { id: true, name: true } });
  if (!supplier) return "gone";
  const review = await db.supplierReview.create({
    data: { supplierId: supplier.id, supplierName: supplier.name, reviewedAt: fromIso(input.reviewedAt), verdict: input.verdict, checks: input.checks, comment: input.comment, doneById: by.id, doneByName: by.name },
    select: { id: true },
  });
  if (input.actionTitle) {
    const due = new Date(now);
    due.setHours(12, 0, 0, 0);
    due.setDate(due.getDate() + ACTION_DAYS);
    await db.action.create({ data: { title: input.actionTitle, why: fmt(m.actionWhy, { name: supplier.name, verdict: verdictLabel(input.verdict, m).toLowerCase() }), source: SOURCE, sourceKey: reviewSourceKey(review.id), priority: 2, responsibleId: by.id, dueDate: due } });
  }
  return review;
}
