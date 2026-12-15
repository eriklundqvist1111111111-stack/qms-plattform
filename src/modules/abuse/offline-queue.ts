/**
 * Kön i mobilen för rapporter som inte gick att skicka (ingen täckning): byggklossen i
 * src/core/offline-queue.ts. Den här filen körs bara i webbläsaren.
 */
import { offlineQueue } from "@/core/offline-queue";

/** `fields` är formulärets fält: texten, de två kryssen, namnet och när det rapporterades. */
export type QueuedCase = { clientId: string; code: string; fields: Record<string, string>; queuedAt: number };

function toFormData(c: QueuedCase): FormData {
  const fd = new FormData();
  fd.set("code", c.code);
  fd.set("clientId", c.clientId);
  for (const [k, v] of Object.entries(c.fields)) fd.set(k, v);
  return fd;
}

export const casesQueue = offlineQueue<QueuedCase, { must: boolean }>({
  db: "qms-offline-abuse", store: "cases", url: "/api/abuse", body: toFormData,
  read: (json) => (json.saved === true && typeof json.must === "boolean" ? { must: json.must } : null),
});
