/**
 * Sparar ett nytt ärende med sina bilder. Används av QR-sidan, av appen och av demon, och ligger därför
 * för sig utan något som bara går att köra i appen.
 */
import { Prisma } from "@prisma/client";
import type { Db } from "@/core/audit";
import { imageType, type ImageType } from "@/core/images";
import { MAX_PHOTOS, PHOTO_MAX_BYTES } from "./rules";

export type NewReport = {
  text: string;
  reporterName: string;
  source: "qr" | "app";
  kind?: "deviation" | "complaint";
  customer?: string;
  orderNo?: string;
  place: { id: string; name: string } | null;
  clientId?: string;
  photos: { type: ImageType; data: Uint8Array }[];
  createdAt?: Date;
};

/** Bilderna från formuläret, kontrollerade: högst tre, inte för stora, och verkligen bilder. Null om något inte stämmer. */
export async function readPhotos(files: FormDataEntryValue[]): Promise<NewReport["photos"] | "errPhoto" | "errPhotoBig"> {
  const out: NewReport["photos"] = [];
  for (const f of files) {
    if (!(f instanceof File) || f.size === 0) continue;
    if (out.length >= MAX_PHOTOS) break;
    if (f.size > PHOTO_MAX_BYTES) return "errPhotoBig";
    const data = new Uint8Array(await f.arrayBuffer());
    const type = imageType(data);
    if (!type) return "errPhoto";
    out.push({ type, data });
  }
  return out;
}

/**
 * Sparar ärendet och ger tillbaka dess nummer. Körs i en ändring (`audited`) för enheten.
 * - Samma `clientId` en gång till ger det ärende som redan finns.
 * - Numret kommer från enhetens räkneverk (`nextNumber`).
 */
export async function createReport(db: Db, r: NewReport): Promise<{ id: string; number: number }> {
  if (r.clientId) {
    const same = await db.report.findFirst({ where: { clientId: r.clientId }, select: { id: true, number: true } });
    if (same) return same;
  }
  const report = await db.report.create({
    data: {
      number: await nextNumber(db), text: r.text, reporterName: r.reporterName, source: r.source, clientId: r.clientId ?? null, kind: r.kind ?? "deviation", customer: r.customer ?? "", orderNo: r.orderNo ?? "",
      placeId: r.place?.id ?? null, placeName: r.place?.name ?? "", ...(r.createdAt ? { createdAt: r.createdAt } : {}),
    },
    select: { id: true, number: true },
  });
  for (const p of r.photos) await db.reportPhoto.create({ data: { reportId: report.id, type: p.type, data: Buffer.from(p.data) } });
  return report;
}

/**
 * Nästa löpnummer i enheten. Räkneverket räknas upp i samma ändring som ärendet sparas, så två
 * samtidiga rapporter får olika nummer, och ett nummer återanvänds aldrig även om ärendet tas bort.
 */
async function nextNumber(db: Db): Promise<number> {
  const counter = await db.reportCounter.findFirst({ select: { id: true } });
  if (counter) return (await db.reportCounter.update({ where: { id: counter.id }, data: { last: { increment: 1 } }, select: { last: true } })).last;
  // Första ärendet i enheten (eller en enhet från före räkneverket): börja efter det högsta som finns.
  const highest = await db.report.findFirst({ select: { number: true }, orderBy: { number: "desc" } });
  return (await db.reportCounter.create({ data: { last: (highest?.number ?? 0) + 1 }, select: { last: true } })).last;
}

/** Försöker igen om två rapporter samtidigt råkade bli enhetens första. */
export async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries || !(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
}
