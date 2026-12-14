/**
 * Kön i mobilen för rapporter som inte gick att skicka (ingen täckning). Hämtad från förskoleappen.
 * Rapporten sparas i webbläsarens databas (IndexedDB), som rymmer bilder; localStorage räcker bara till
 * några få. Kön skickas när nätet kommer tillbaka, när sidan öppnas igen och var 30:e sekund.
 * Den här filen körs bara i webbläsaren.
 */
export type QueuedReport = { clientId: string; code: string; fields: Record<string, string>; photos: Blob[]; queuedAt: number };

const DB = "qms-offline";
const STORE = "reports";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "clientId" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).finally(() => db.close());
}

export const enqueue = (r: QueuedReport) => run("readwrite", (s) => s.put(r));
export const queued = () => run<QueuedReport[]>("readonly", (s) => s.getAll());
const remove = (clientId: string) => run("readwrite", (s) => s.delete(clientId));

function toFormData(r: Omit<QueuedReport, "queuedAt">): FormData {
  const fd = new FormData();
  fd.set("code", r.code);
  fd.set("clientId", r.clientId);
  for (const [k, v] of Object.entries(r.fields)) fd.set(k, v);
  r.photos.forEach((p, i) => fd.append("photo", p, `bild-${i + 1}.jpg`));
  return fd;
}

export type SendResult = { ok: true; number: number } | { ok: false; offline: true } | { ok: false; offline: false; error: string | null };

/**
 * Skickar en rapport. Går den inte fram (inget nät, eller servern svarar inte) räknas den som offline.
 * `navigator.onLine` är inte pålitlig, så den avgör inte.
 */
export async function send(r: Omit<QueuedReport, "queuedAt">): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetch("/api/report", { method: "POST", body: toFormData(r) });
  } catch {
    return { ok: false, offline: true };
  }
  // Servern svarar inte, eller för många rapporter just nu: försök igen senare.
  if (res.status >= 500 || res.status === 429) return { ok: false, offline: true };
  const body = (await res.json().catch(() => ({}))) as { number?: number; error?: string };
  if (res.ok && typeof body.number === "number") return { ok: true, number: body.number };
  return { ok: false, offline: false, error: body.error ?? null };
}

let flushing = false;

/** Skickar allt i kön. Det som servern nekar (t.ex. en avstängd plats) tas bort; resten ligger kvar. */
export async function flush(): Promise<number> {
  if (flushing || typeof indexedDB === "undefined") return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const r of await queued()) {
      const result = await send(r);
      if (result.ok || !result.offline) {
        await remove(r.clientId);
        if (result.ok) sent++;
      } else break;
    }
  } finally {
    flushing = false;
  }
  return sent;
}
