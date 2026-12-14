/** Bilder som laddas upp (logotypen, bilder till ärenden): vad filen är, läst ur dess första byte. */

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);

/**
 * Vilken sorts bild det är, läst ur filen och inte ur namnet eller det webbläsaren påstår.
 * Bara PNG, JPEG och WebP. SVG tas inte emot: en SVG kan innehålla skript.
 */
export function imageType(bytes: Uint8Array): ImageType | null {
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(bytes, [0x52, 0x49, 0x46, 0x46]) && starts(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}
