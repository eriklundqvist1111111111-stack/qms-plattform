/**
 * Sparar i krisplanen: telefonlistan, enhetens egna steg i en rutin och när planen fastställs. Körs i en
 * ändring (`asUser`) för enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon
 * kan använda det.
 */
import type { Db } from "@/core/audit";
import { MAX_CONTACTS, type ContactInput } from "./rules";

/** Ett nummer i telefonlistan, sist. */
export async function addContact(db: Db, input: ContactInput): Promise<"ok" | "full"> {
  const n = await db.crisisContact.count();
  if (n >= MAX_CONTACTS) return "full";
  await db.crisisContact.create({ data: { label: input.label, phone: input.phone, sort: n } });
  return "ok";
}

export async function removeContact(db: Db, id: string): Promise<void> {
  await db.crisisContact.deleteMany({ where: { id } });
}

/** Enhetens egna steg i en rutin. Samma steg som redan är sparade sparas inte om. */
export async function saveRoutine(db: Db, key: string, steps: string[]): Promise<void> {
  const text = steps.join("\n");
  const row = await db.crisisRoutine.findFirst({ where: { key }, select: { id: true, steps: true } });
  if (!row) await db.crisisRoutine.create({ data: { key, steps: text } });
  else if (row.steps !== text) await db.crisisRoutine.update({ where: { id: row.id }, data: { steps: text } });
}

/** Tillbaka till förslaget i paketet. */
export async function resetRoutine(db: Db, key: string): Promise<void> {
  await db.crisisRoutine.deleteMany({ where: { key } });
}

/**
 * Den ansvariga fastställer krisplanen, eller har gått igenom den igen. Kräver minst ett eget nummer i
 * telefonlistan: en plan utan någon att ringa är inte klar.
 */
export async function adoptPlan(db: Db, by: { id: string; name: string }, now = new Date()): Promise<"ok" | "contact"> {
  if ((await db.crisisContact.count()) === 0) return "contact";
  const row = await db.crisisPlan.findFirst({ select: { id: true } });
  const data = { adoptedAt: now, adoptedById: by.id, adoptedByName: by.name };
  if (row) await db.crisisPlan.update({ where: { id: row.id }, data });
  else await db.crisisPlan.create({ data });
  return "ok";
}
