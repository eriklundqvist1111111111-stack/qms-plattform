/**
 * Exporten av allt (docs/kunder.md): hur en rad ur databasen skrivs i filerna för datorer. Hemligheter är
 * aldrig med (avtryck av lösenord, nycklar och koder), och bilder skrivs som egna filer, inte i texten.
 * Ren räkning utan databas.
 */

/** Fält som aldrig lämnar appen: avtryck av lösenord, nycklar till länkar och krypterade hemligheter. */
export function isSecretField(key: string): boolean {
  return /hash$/i.test(key) || /^secret$/i.test(key) || /token/i.test(key);
}

const isBytes = (v: unknown): v is Uint8Array => v instanceof Uint8Array;

/** Raden utan hemligheter och utan bilddata. */
export function exportRow(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).filter(([key, value]) => !isSecretField(key) && !isBytes(value)));
}

/** Raderna som text (JSON), med datum som ISO-tid. */
export function exportJson(rows: Record<string, unknown>[]): string {
  return `${JSON.stringify(rows.map(exportRow), null, 1)}\n`;
}

/** Filändelsen för en bild av en viss sort. */
export function imageExt(type: string): string {
  return ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as Record<string, string>)[type] ?? "bin";
}
