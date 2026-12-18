/**
 * Sparar ett nytt ärende med sina bilder. Används av QR-sidan, av appen och av demon, och ligger därför
 * för sig utan något som bara går att köra i appen.
 */
import { withTrash } from "@/core/trash";
import type { Db } from "@/core/audit";
import { imageType, type ImageType } from "@/core/images";
import { MAX_PHOTOS, PHOTO_MAX_BYTES } from "./rules";

export type NewReport = {
  text: string;
  reporterName: string;
  source: "qr" | "app";
  /** "deviation", "complaint" eller nyckeln för en av paketets sorter. */
  kind?: string;
  customer?: string;
  orderNo?: string;
  place: { id: string; name: string } | null;
  clientId?: string;
  photos: { type: ImageType; data: Uint8Array }[];
  createdAt?: Date;
  /** Det ärendet gäller i en annan modul, t.ex. en leverantör. */
  subject?: { kind: string; id: string; name: string } | null;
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
    // Också ett ärende i papperskorgen räknas: det blir inget nytt om mobilen skickar samma rapport igen.
    const same = await withTrash(() => db.report.findFirst({ where: { clientId: r.clientId }, select: { id: true, number: true } }));
    if (same) return same;
  }
  const report = await db.report.create({
    data: {
      number: await nextNumber(db), text: r.text, reporterName: r.reporterName, source: r.source, clientId: r.clientId ?? null, kind: r.kind ?? "deviation", customer: r.customer ?? "", orderNo: r.orderNo ?? "",
      placeId: r.place?.id ?? null, placeName: r.place?.name ?? "",
      subjectKind: r.subject?.kind ?? "", subjectId: r.subject?.id ?? "", subjectName: r.subject?.name ?? "", ...(r.createdAt ? { createdAt: r.createdAt } : {}),
    },
    select: { id: true, number: true, unitId: true },
  });
  if (r.photos.length) {
    // Bilderna sparas i fillagringen (docs/fillagring.md). Hämtas först här: demon och skripten har inga bilder,
    // och ska kunna köras utan det som bara finns i appen.
    const { savePhoto } = await import("./photo-store");
    for (const p of r.photos) await savePhoto(db, report, p, r.reporterName);
  }
  return { id: report.id, number: report.number };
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

/**
 * Bockar av eller ur en punkt under Att göra. Punkten måste finnas i sortens lista (`keys`). Samma läge
 * sparas inte om.
 */
export async function setTodo(db: Db, id: string, keys: string[], key: string, done: boolean): Promise<boolean> {
  if (!keys.includes(key)) return false;
  const row = await db.report.findFirst({ where: { id }, select: { todoDone: true } });
  if (!row) return false;
  const set = new Set(row.todoDone);
  if (done) set.add(key);
  else set.delete(key);
  const todoDone = keys.filter((k) => set.has(k));
  if (todoDone.join() !== row.todoDone.join()) await db.report.update({ where: { id }, data: { todoDone } });
  return true;
}

/** Försöker igen om två rapporter samtidigt råkade bli enhetens första (src/core/retry.ts). */
export { withRetry } from "@/core/retry";
