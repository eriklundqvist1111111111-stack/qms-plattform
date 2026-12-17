/**
 * Nivån Utökad (docs/dokument.md): fyra ögon på dokumentens versioner. En ny version är först ett utkast.
 * Den som skrev lämnar det till granskning, och en annan ansvarig godkänner. Först då blir versionen
 * gällande, och den förra ersatt. Båda skriver under med sitt lösenord (kontrolleras av den som anropar).
 *
 * Allt körs i en ändring (`audited`) för enheten, så att det loggas.
 */
import "server-only";
import type { Db } from "@/core/audit";
import { addMonths, fromIso, toIso, todayIso } from "@/core/dates";
import { compareVersions, CURRENT, effectiveDay } from "./rules";

type By = { id: string; name: string };
export type DraftInput = { version: string; validMonths: number; reason: string; changes: string; validFrom?: string };
export type DraftResult = "ok" | "gone" | "has-pending" | "version-low" | "version-used";

const label = (code: string, version: string) => `${code} v${version}`;

/**
 * Ett utkast till en ny version av dokumentet. Högst ett åt gången. Numret ska vara högre än den gällande
 * versionens. Dagen då versionen börjar gälla sätts när den godkänns.
 */
export async function createDraft(db: Db, documentId: string, input: DraftInput, by: By, now = new Date()): Promise<DraftResult> {
  const doc = await db.document.findFirst({ where: { id: documentId, withdrawnAt: null }, select: { id: true, versions: { select: { version: true, stage: true, obsoleteAt: true } } } });
  if (!doc) return "gone";
  if (doc.versions.some((v) => v.stage !== "approved")) return "has-pending";
  const current = doc.versions.find((v) => v.stage === "approved" && v.obsoleteAt === null);
  if (current && compareVersions(input.version, current.version) <= 0) return "version-low";
  if (doc.versions.some((v) => v.version === input.version)) return "version-used";
  // Dagen då versionen ska börja gälla står i utkastet. Den blir aldrig tidigare än dagen den godkänns.
  const from = input.validFrom || todayIso(now);
  await db.documentVersion.create({
    data: { documentId, version: input.version, validMonths: input.validMonths, reason: input.reason, changes: input.changes, stage: "draft", signedAt: fromIso(from), reviewAt: fromIso(addMonths(from, input.validMonths)), createdById: by.id },
  });
  return "ok";
}

/** Den som skrev ändrar sitt utkast. Bara medan det är ett utkast. */
export async function updateDraft(db: Db, versionId: string, input: DraftInput, by: By, now = new Date()): Promise<DraftResult> {
  const v = await db.documentVersion.findFirst({ where: { id: versionId, stage: "draft", createdById: by.id }, select: { id: true, documentId: true, document: { select: { versions: { select: { id: true, version: true, stage: true, obsoleteAt: true } } } } } });
  if (!v) return "gone";
  const others = v.document.versions.filter((x) => x.id !== v.id);
  const current = others.find((x) => x.stage === "approved" && x.obsoleteAt === null);
  if (current && compareVersions(input.version, current.version) <= 0) return "version-low";
  if (others.some((x) => x.version === input.version)) return "version-used";
  const from = input.validFrom || todayIso(now);
  await db.documentVersion.update({ where: { id: v.id }, data: { version: input.version, validMonths: input.validMonths, reason: input.reason, changes: input.changes, signedAt: fromIso(from), reviewAt: fromIso(addMonths(from, input.validMonths)) } });
  return "ok";
}

/** Den som skrev lämnar utkastet till granskning, och skriver under. */
export async function submitDraft(db: Db, versionId: string, by: By, now = new Date()): Promise<"ok" | "gone"> {
  const v = await db.documentVersion.findFirst({ where: { id: versionId, stage: "draft", createdById: by.id }, select: { id: true, version: true, document: { select: { code: true } } } });
  if (!v) return "gone";
  const n = await db.documentVersion.updateMany({ where: { id: v.id, stage: "draft" }, data: { stage: "review", submittedAt: now, returnNote: "" } });
  if (n.count !== 1) return "gone";
  // En tidigare underskrift från samma utkast (det skickades tillbaka) ersätts.
  await db.documentSignature.deleteMany({ where: { versionId: v.id } });
  await db.documentSignature.create({ data: { versionId: v.id, label: label(v.document.code, v.version), role: "author", userId: by.id, name: by.name, signedAt: now } });
  return "ok";
}

/**
 * En annan ansvarig godkänner. Versionen blir gällande dagen som står i utkastet, men tidigast i dag. Är dagen
 * senare väntar versionen på den (`scheduled`), och den förra gäller till dess (`activateDue`). Den som skrev
 * kan aldrig godkänna sin egen version: det kontrolleras här också, inte bara på sidan.
 */
export async function approveVersion(db: Db, versionId: string, by: By, now = new Date()): Promise<"ok" | "gone" | "own"> {
  const v = await db.documentVersion.findFirst({ where: { id: versionId, stage: "review" }, select: { id: true, version: true, validMonths: true, signedAt: true, documentId: true, createdById: true, document: { select: { code: true } } } });
  if (!v) return "gone";
  if (v.createdById === by.id) return "own";
  const today = todayIso(now);
  const from = effectiveDay(toIso(v.signedAt), today);
  const later = from > today;
  const n = await db.documentVersion.updateMany({ where: { id: v.id, stage: "review" }, data: { stage: later ? "scheduled" : "approved", signedAt: fromIso(from), reviewAt: fromIso(addMonths(from, v.validMonths)) } });
  if (n.count !== 1) return "gone";
  if (!later) await db.documentVersion.updateMany({ where: { documentId: v.documentId, id: { not: v.id }, ...CURRENT }, data: { obsoleteAt: fromIso(today) } });
  await db.documentSignature.create({ data: { versionId: v.id, label: label(v.document.code, v.version), role: "approver", userId: by.id, name: by.name, signedAt: now } });
  return "ok";
}

/** Granskaren skickar tillbaka utkastet till den som skrev, med en rad om varför. */
export async function returnDraft(db: Db, versionId: string, note: string, by: By): Promise<"ok" | "gone" | "own"> {
  const v = await db.documentVersion.findFirst({ where: { id: versionId, stage: "review" }, select: { id: true, createdById: true } });
  if (!v) return "gone";
  if (v.createdById === by.id) return "own";
  const n = await db.documentVersion.updateMany({ where: { id: v.id, stage: "review" }, data: { stage: "draft", returnNote: note, submittedAt: null } });
  return n.count === 1 ? "ok" : "gone";
}

/**
 * Tar bort en version som väntar (utkast eller på granskning; med `scheduledToo` också en godkänd som väntar på sin dag). Svarar med filens plats i lagringen, om
 * versionen hade en fil, så att den som anropar kan ta bort den. Null om versionen inte finns eller är godkänd.
 */
export async function withdrawDraft(db: Db, versionId: string, scheduledToo = false): Promise<{ pathname: string | null } | null> {
  const v = await db.documentVersion.findFirst({ where: { id: versionId, stage: { in: scheduledToo ? ["draft", "review", "scheduled"] : ["draft", "review"] } }, select: { id: true, file: { select: { pathname: true } } } });
  if (!v) return null;
  await db.documentVersion.delete({ where: { id: v.id } });
  return { pathname: v.file?.pathname ?? null };
}

/**
 * Godkända versioner vars dag har kommit blir gällande, och den förra ersatt. Körs av morgonens körning och när
 * någon öppnar dokumenten, inom enheten. Svarar med hur många som började gälla.
 */
export async function activateDue(db: Db, now = new Date()): Promise<number> {
  const today = todayIso(now);
  const due = await db.documentVersion.findMany({ where: { stage: "scheduled", signedAt: { lte: fromIso(today) } }, select: { id: true, documentId: true, signedAt: true }, orderBy: { signedAt: "asc" } });
  for (const v of due) {
    await db.documentVersion.updateMany({ where: { documentId: v.documentId, id: { not: v.id }, ...CURRENT }, data: { obsoleteAt: v.signedAt } });
    await db.documentVersion.update({ where: { id: v.id }, data: { stage: "approved" } });
  }
  return due.length;
}
