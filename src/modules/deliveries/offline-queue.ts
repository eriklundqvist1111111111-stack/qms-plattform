/**
 * Kön i mobilen för leveranser som inte gick att skicka (ingen täckning): byggklossen i
 * src/core/offline-queue.ts. Den här filen körs bara i webbläsaren.
 */
import { offlineQueue } from "@/core/offline-queue";

/** `fields` är formulärets fält: namnet, när leveransen togs emot, och det som fylldes i. */
export type QueuedDelivery = { clientId: string; code: string; fields: Record<string, string>; queuedAt: number };

function toFormData(d: QueuedDelivery): FormData {
  const fd = new FormData();
  fd.set("code", d.code);
  fd.set("clientId", d.clientId);
  for (const [k, v] of Object.entries(d.fields)) fd.set(k, v);
  return fd;
}

export const deliveriesQueue = offlineQueue<QueuedDelivery, { ok: boolean }>({
  db: "qms-offline-deliveries", store: "deliveries", url: "/api/delivery", body: toFormData,
  read: (json) => (json.saved === true && typeof json.ok === "boolean" ? { ok: json.ok } : null),
});
