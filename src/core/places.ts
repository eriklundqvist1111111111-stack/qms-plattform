/**
 * Platser med QR-kod (docs/platser.md): reglerna som rena funktioner. En plats hör till en enhet, och
 * koden i QR-kodens adress säger vilken. Den som skannar loggar aldrig in.
 */
import { randomBytes } from "node:crypto";
import { z } from "zod";

/** Utan l, o, 0 och 1, som är lätta att blanda ihop om någon måste skriva av koden. */
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
export const PLACE_CODE = /^[a-kmnp-z2-9]{12}$/;

/** En slumpad kod på tolv tecken. Den går inte att gissa, och byts aldrig, så att skylten fortsätter fungera. */
export function newPlaceCode(): string {
  return [...randomBytes(12)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const placeNameSchema = z.string().trim().min(1).max(80);
