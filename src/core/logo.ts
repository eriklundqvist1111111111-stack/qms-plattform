/** Företagets logotyp (docs/utseende.md): reglerna som rena funktioner. */

/** Bilden förminskas i webbläsaren innan den skickas, så den här gränsen nås sällan. */
export const LOGO_MAX_BYTES = 300 * 1024;
/** Längsta sidan efter förminskningen, i bildpunkter. */
export const LOGO_MAX_SIDE = 512;

export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type LogoType = (typeof LOGO_TYPES)[number];

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);

/**
 * Vilken sorts bild det är, läst ur filens första byte och inte ur namnet eller det webbläsaren påstår.
 * Bara PNG, JPEG och WebP. SVG tas inte emot: en SVG kan innehålla skript.
 */
export function logoType(bytes: Uint8Array): LogoType | null {
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(bytes, [0x52, 0x49, 0x46, 0x46]) && starts(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

/** Adressen till logotypen. Tidpunkten gör att webbläsaren hämtar en ny bild när den har bytts. */
export function logoUrl(logoAt: number | null): string | null {
  return logoAt ? `/logo?v=${logoAt}` : null;
}
