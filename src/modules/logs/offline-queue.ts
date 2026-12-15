/**
 * Kön i mobilen för mätvärden som inte gick att skicka (ingen täckning): byggklossen i
 * src/core/offline-queue.ts. En omgång är det som skickades på en gång från platsens formulär. Den här
 * filen körs bara i webbläsaren.
 */
import { offlineQueue } from "@/core/offline-queue";

/** `fields` är formulärets fält: namnet, tiden då värdena mättes, och värdena per mätpunkt. `count` är antalet värden. */
export type QueuedReadings = { clientId: string; code: string; fields: Record<string, string>; count: number; queuedAt: number };

function toFormData(r: QueuedReadings): FormData {
  const fd = new FormData();
  fd.set("code", r.code);
  fd.set("clientId", r.clientId);
  for (const [k, v] of Object.entries(r.fields)) fd.set(k, v);
  return fd;
}

export const readingsQueue = offlineQueue<QueuedReadings, { saved: number; out: number }>({
  db: "qms-offline-logs", store: "readings", url: "/api/log", body: toFormData,
  read: (json) => (typeof json.saved === "number" && typeof json.out === "number" ? { saved: json.saved, out: json.out } : null),
});
