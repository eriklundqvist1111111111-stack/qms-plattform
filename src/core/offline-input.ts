/**
 * Det servern läser från mobilens kö (src/core/offline-queue.ts): när något hände, och mobilens id för det.
 * Rena funktioner, delade av sidorna utan inloggning.
 */

/** Det som sparades i mobilen utan täckning räknas från när det hände, om det är högst så här gammalt. */
export const OFFLINE_MAX_DAYS = 3;

/**
 * När något hände, enligt mobilen. Tiden gäller om den går att läsa, inte ligger i framtiden och är högst
 * tre dygn gammal. Annars gäller nu.
 */
export function measuredTime(raw: string | null | undefined, now: Date): Date {
  const t = raw ? new Date(raw) : null;
  if (!t || Number.isNaN(t.getTime())) return now;
  if (t.getTime() > now.getTime()) return now;
  return now.getTime() - t.getTime() <= OFFLINE_MAX_DAYS * 86_400_000 ? t : now;
}

/** Id:t från mobilen för det som skickades. Null om det inte ser ut som ett id. */
export function clientIdOf(raw: unknown): string | null {
  return typeof raw === "string" && /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : null;
}
