/**
 * Kön i mobilen för rapporter som inte gick att skicka (ingen täckning): byggklossen i
 * src/core/offline-queue.ts, med rapportens fält och bilder. Den här filen körs bara i webbläsaren.
 */
import { offlineQueue } from "@/core/offline-queue";

export type QueuedReport = { clientId: string; code: string; fields: Record<string, string>; photos: Blob[]; queuedAt: number };

function toFormData(r: Omit<QueuedReport, "queuedAt">): FormData {
  const fd = new FormData();
  fd.set("code", r.code);
  fd.set("clientId", r.clientId);
  for (const [k, v] of Object.entries(r.fields)) fd.set(k, v);
  r.photos.forEach((p, i) => fd.append("photo", p, `bild-${i + 1}.jpg`));
  return fd;
}

// Namnen i webbläsarens databas är de som alltid har använts: det som väntar i en mobil ligger där.
const queue = offlineQueue<QueuedReport, number>({ db: "qms-offline", store: "reports", url: "/api/report", body: toFormData, read: (json) => (typeof json.number === "number" ? json.number : null) });

export type SendResult = { ok: true; number: number } | { ok: false; offline: true } | { ok: false; offline: false; error: string | null };

export const enqueue = queue.enqueue;
export const queued = queue.queued;
export const flush = queue.flush;

/** Skickar en rapport. Går den inte fram räknas den som offline. */
export async function send(r: Omit<QueuedReport, "queuedAt">): Promise<SendResult> {
  const result = await queue.send({ ...r, queuedAt: Date.now() });
  return result.ok ? { ok: true, number: result.data } : result;
}
