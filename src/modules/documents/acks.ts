/**
 * Kvittens på att personalen har läst ett dokument (docs/dokument.md). Den ansvariga markerar att ett dokument
 * ska kvitteras. Var och en som är inloggad kvitterar då den gällande versionen själv, och för den som saknar
 * inloggning skriver någon in namnet. En ny version ska kvitteras på nytt. Körs inom enheten.
 *
 * Nivån Utökad: en godkänd version som gäller från ett senare datum ska läsas före det, så det är den som
 * kvitteras. Och dokumentet kan ha utvalda läsare (`DocumentReader`): då ska bara de kvittera.
 */
import { CURRENT, isReader } from "./rules";
import "server-only";
import type { Db } from "@/core/audit";
import { toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { byName } from "@/core/sort";

/** Rollerna som ska kvittera: alla som arbetar här. En läsare (t.ex. en revisor) ska inte. */
const READERS = { role: { not: "READER" as const }, active: true, readLink: null };

export type AckState = {
  versionId: string;
  /** De som har kvitterat den gällande versionen, de senaste först. */
  done: { id: string; name: string; how: string; at: Date }[];
  /** Inloggade som inte har kvitterat än. */
  missing: string[];
  /** Hur många av de inloggade som har kvitterat. */
  users: { done: number; total: number };
};

/** Läget för den gällande versionen av ett dokument. */
export async function ackState(versionId: string): Promise<AckState> {
  const [acks, everyone, chosen] = await Promise.all([
    prisma.documentAck.findMany({ where: { versionId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, how: true, createdAt: true, userId: true } }),
    prisma.user.findMany({ where: READERS, select: { id: true, name: true } }),
    prisma.documentReader.findMany({ where: { document: { versions: { some: { id: versionId } } } }, select: { userId: true } }),
  ]);
  const readers = chosen.map((r) => r.userId);
  const people = everyone.filter((p) => isReader(readers, p.id));
  const acked = new Set(acks.map((a) => a.userId).filter(Boolean));
  return {
    versionId,
    done: acks.map((a) => ({ id: a.id, name: a.name, how: a.how, at: a.createdAt })),
    missing: byName(people.filter((p) => !acked.has(p.id))).map((p) => p.name),
    users: { done: people.filter((p) => acked.has(p.id)).length, total: people.length },
  };
}

/** Versionen som ska kvitteras: den som är godkänd och väntar på sin dag om det finns en, annars den gällande. */
const TO_READ = { OR: [CURRENT, { stage: "scheduled" }] };
const target = <T extends { stage: string }>(versions: T[]): T | undefined => versions.find((v) => v.stage === "scheduled") ?? versions[0];

/**
 * Dokumenten som personen ska läsa och kvittera: de som ska kvitteras, där hen är bland läsarna och inte har
 * kvitterat versionen. `before` är dagen versionen börjar gälla, när den ska läsas före det.
 */
export async function toAcknowledge(userId: string): Promise<{ id: string; code: string; title: string; before: string | null }[]> {
  // Bara den som arbetar på enheten: inte en läsare, och inte någon från en annan enhet.
  const person = await prisma.user.findFirst({ where: { id: userId, active: true, role: { not: "READER" }, readLink: null }, select: { id: true } });
  if (!person) return [];
  const docs = await prisma.document.findMany({
    where: { mustRead: true, withdrawnAt: null },
    orderBy: { code: "asc" },
    select: { id: true, code: true, title: true, readers: { select: { userId: true } }, versions: { where: TO_READ, select: { stage: true, signedAt: true, acks: { where: { userId }, select: { id: true } } } } },
  });
  return docs.flatMap((d) => {
    const v = target(d.versions);
    if (!v || v.acks.length > 0 || !isReader(d.readers.map((r) => r.userId), userId)) return [];
    return [{ id: d.id, code: d.code, title: d.title, before: v.stage === "scheduled" ? toIso(v.signedAt) : null }];
  });
}

async function current(db: Db, documentId: string) {
  const versions = await db.documentVersion.findMany({ where: { documentId, ...TO_READ, document: { mustRead: true, withdrawnAt: null } }, select: { id: true, version: true, stage: true, document: { select: { code: true } } } });
  return target(versions) ?? null;
}

/**
 * Nivån Utökad: vilka som ska läsa dokumentet. En tom lista betyder alla. Bara de som arbetar på enheten kan
 * väljas. Rader som inte ändras rörs inte, så att ändringsloggen bara visar det som ändrades.
 */
export async function setReaders(db: Db, documentId: string, userIds: string[]): Promise<"ok" | "gone"> {
  const doc = await db.document.findFirst({ where: { id: documentId }, select: { id: true, code: true, readers: { select: { id: true, userId: true } } } });
  if (!doc) return "gone";
  const people = await db.user.findMany({ where: { ...READERS, id: { in: userIds } }, select: { id: true, name: true } });
  const wanted = new Set(people.map((p) => p.id));
  const has = new Set(doc.readers.map((r) => r.userId));
  const gone = doc.readers.filter((r) => !wanted.has(r.userId)).map((r) => r.id);
  if (gone.length) await db.documentReader.deleteMany({ where: { id: { in: gone } } });
  const added = people.filter((p) => !has.has(p.id));
  if (added.length) await db.documentReader.createMany({ data: added.map((p) => ({ documentId: doc.id, userId: p.id, label: doc.code, name: p.name })) });
  return "ok";
}

/** De som går att välja som läsare, och de som är valda. */
export async function readerChoice(documentId: string): Promise<{ people: { id: string; name: string }[]; chosen: string[] }> {
  const [people, chosen] = await Promise.all([
    prisma.user.findMany({ where: READERS, select: { id: true, name: true } }),
    prisma.documentReader.findMany({ where: { documentId }, select: { userId: true } }),
  ]);
  return { people: byName(people), chosen: chosen.map((r) => r.userId) };
}

/** Slår på eller av att dokumentet ska kvitteras. Samma läge sparas inte om. Kvittenserna som finns ligger kvar. */
export async function setMustRead(db: Db, documentId: string, on: boolean): Promise<void> {
  await db.document.updateMany({ where: { id: documentId, mustRead: !on }, data: { mustRead: on } });
}

/** Den inloggade kvitterar den gällande versionen. En gång per version. */
export async function acknowledge(db: Db, documentId: string, by: { id: string; name: string }): Promise<"ok" | "gone"> {
  const v = await current(db, documentId);
  if (!v) return "gone";
  if (!(await db.documentAck.findFirst({ where: { versionId: v.id, userId: by.id }, select: { id: true } }))) {
    await db.documentAck.create({ data: { versionId: v.id, label: `${v.document.code} v${v.version}`, userId: by.id, name: by.name, how: "app" } });
  }
  return "ok";
}

/** Någon skriver in namnet på en som har läst men saknar inloggning. Samma namn en gång per version. */
export async function acknowledgeFor(db: Db, documentId: string, name: string, addedBy: string): Promise<"ok" | "gone" | "has"> {
  const v = await current(db, documentId);
  if (!v) return "gone";
  const same = await db.documentAck.findMany({ where: { versionId: v.id }, select: { name: true } });
  if (same.some((a) => a.name.toLowerCase() === name.toLowerCase())) return "has";
  await db.documentAck.create({ data: { versionId: v.id, label: `${v.document.code} v${v.version}`, name, how: "paper", addedByName: addedBy } });
  return "ok";
}

/** Tar bort en kvittens som skrivits in fel. Den som har kvitterat själv går inte att ta bort härifrån. */
export async function removeAck(db: Db, ackId: string): Promise<void> {
  await db.documentAck.deleteMany({ where: { id: ackId, how: "paper" } });
}

/** Kvittenserna under en period, till revisionsmappen. */
export async function acksBetween(range: { gte: Date; lt: Date }) {
  return prisma.documentAck.findMany({ where: { createdAt: range }, orderBy: { createdAt: "asc" }, select: { label: true, name: true, how: true, createdAt: true, version: { select: { document: { select: { title: true } } } } } });
}
