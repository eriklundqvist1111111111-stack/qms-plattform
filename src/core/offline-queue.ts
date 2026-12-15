/**
 * Kön i mobilen för det som inte gick att skicka (ingen täckning). Hämtad från förskoleappen, och delad av
 * sidorna utan inloggning: rapporterna och loggarna har var sin kö. Det som väntar sparas i webbläsarens
 * databas (IndexedDB), som rymmer bilder; localStorage räcker bara till några få. Kön skickas när nätet
 * kommer tillbaka, när sidan öppnas igen och var 30:e sekund. Den här filen körs bara i webbläsaren.
 *
 * Varje sak har ett `clientId`. Servern sparar samma id bara en gång, så det som skickas två gånger (t.ex.
 * när svaret aldrig kom fram) blir ändå bara en rad.
 */
export type SendResult<R> = { ok: true; data: R } | { ok: false; offline: true } | { ok: false; offline: false; error: string | null };

export type OfflineQueue<T extends { clientId: string }, R> = {
  /** Lägger en sak i kön. */
  enqueue: (item: T) => Promise<unknown>;
  /** Det som väntar, äldst först. */
  queued: () => Promise<T[]>;
  /** Skickar en sak. Går den inte fram (inget nät, eller servern svarar inte) räknas den som offline. */
  send: (item: T) => Promise<SendResult<R>>;
  /** Skickar allt i kön. Det som servern nekar (t.ex. en avstängd plats) tas bort; resten ligger kvar. */
  flush: () => Promise<number>;
};

/**
 * En kö. `db` och `store` är namnen i webbläsarens databas (byts aldrig: det som väntar hos en användare
 * ligger där), `url` dit det skickas, `body` gör om saken till ett formulär och `read` läser serverns svar
 * (null om svaret inte går att förstå).
 */
export function offlineQueue<T extends { clientId: string }, R>(opts: { db: string; store: string; url: string; body: (item: T) => FormData; read: (json: Record<string, unknown>) => R | null }): OfflineQueue<T, R> {
  function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(opts.db, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(opts.store, { keyPath: "clientId" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function run<V>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<V>): Promise<V> {
    const db = await open();
    return new Promise<V>((resolve, reject) => {
      const req = fn(db.transaction(opts.store, mode).objectStore(opts.store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).finally(() => db.close());
  }

  const enqueue = (item: T) => run("readwrite", (s) => s.put(item));
  const queued = () => run<T[]>("readonly", (s) => s.getAll());
  const remove = (clientId: string) => run("readwrite", (s) => s.delete(clientId));

  // `navigator.onLine` är inte pålitlig, så den avgör inte: det som inte går fram räknas som offline.
  async function send(item: T): Promise<SendResult<R>> {
    let res: Response;
    try {
      res = await fetch(opts.url, { method: "POST", body: opts.body(item) });
    } catch {
      return { ok: false, offline: true };
    }
    // Servern svarar inte, eller för mycket just nu: försök igen senare.
    if (res.status >= 500 || res.status === 429) return { ok: false, offline: true };
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const data = res.ok ? opts.read(json) : null;
    if (data !== null) return { ok: true, data };
    return { ok: false, offline: false, error: typeof json.error === "string" ? json.error : null };
  }

  let flushing = false;

  async function flush(): Promise<number> {
    if (flushing || typeof indexedDB === "undefined") return 0;
    flushing = true;
    let sent = 0;
    try {
      for (const item of await queued()) {
        const result = await send(item);
        if (result.ok || !result.offline) {
          await remove(item.clientId);
          if (result.ok) sent++;
        } else break;
      }
    } finally {
      flushing = false;
    }
    return sent;
  }

  return { enqueue, queued, send, flush };
}
