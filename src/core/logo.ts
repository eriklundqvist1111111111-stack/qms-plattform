/** Företagets logotyp (docs/utseende.md): reglerna som rena funktioner. */

import { IMAGE_TYPES, imageType, type ImageType } from "./images";

/** Bilden förminskas i webbläsaren innan den skickas, så den här gränsen nås sällan. */
export const LOGO_MAX_BYTES = 300 * 1024;
/** Längsta sidan efter förminskningen, i bildpunkter. */
export const LOGO_MAX_SIDE = 512;

export const LOGO_TYPES = IMAGE_TYPES;
export type LogoType = ImageType;
/** Vad filen är, läst ur dess första byte (src/core/images.ts). */
export const logoType = imageType;

/** Adressen till logotypen. Tidpunkten gör att webbläsaren hämtar en ny bild när den har bytts. */
export function logoUrl(logoAt: number | null): string | null {
  return logoAt ? `/logo?v=${logoAt}` : null;
}
