/**
 * Koderna till tvåstegsinloggningen (docs/sakerhet.md): sexsiffriga koder som byts var 30:e sekund, enligt
 * RFC 6238 (TOTP, med HMAC-SHA1 som apparna Google Authenticator och Microsoft Authenticator räknar med).
 * Ren räkning, utan databas, så att den går att testa mot standardens egna exempel.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP_SECONDS = 30;
export const DIGITS = 6;

/** Base32 utan utfyllnad, som apparna vill ha hemligheten. */
export function toBase32(bytes: Uint8Array): string {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function fromBase32(text: string): Buffer {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of text.toUpperCase().replace(/[\s=-]/g, "")) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("Ogiltig base32.");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** En ny hemlighet: 20 slumpade byte, som standarden rekommenderar för SHA1. */
export function newSecret(): string {
  return toBase32(randomBytes(20));
}

/** Tidssteget för en tidpunkt (millisekunder). */
export const counterAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);

/** Koden för ett tidssteg. */
export function codeFor(secret: string, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", fromBase32(secret)).update(msg).digest();
  const at = mac[mac.length - 1]! & 15;
  const num = ((mac[at]! & 127) << 24) | (mac[at + 1]! << 16) | (mac[at + 2]! << 8) | mac[at + 3]!;
  return String(num % 10 ** DIGITS).padStart(DIGITS, "0");
}

/** Koden som appen visar vid en tidpunkt. */
export const codeAt = (secret: string, ms: number) => codeFor(secret, counterAt(ms));

/** Mellanslag och bindestreck tas bort: apparna visar ofta koden som "123 456". */
export const cleanCode = (input: string) => input.replace(/[\s-]/g, "");

/**
 * Stämmer koden? Steget före och efter godtas också, eftersom klockor går lite olika. Svarar med
 * tidssteget koden hör till (för att samma kod inte ska gå att använda igen), eller null.
 * `after`: bara steg efter det godtas.
 */
export function matchCode(secret: string, input: string, ms: number, after = 0): number | null {
  const code = cleanCode(input);
  if (!/^\d{6}$/.test(code)) return null;
  const now = counterAt(ms);
  for (const counter of [now, now - 1, now + 1]) {
    if (counter <= after) continue;
    if (timingSafeEqual(Buffer.from(codeFor(secret, counter)), Buffer.from(code))) return counter;
  }
  return null;
}

/** Adressen i QR-koden som appen skannar. */
export function otpauthUrl(issuer: string, account: string, secret: string): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
}

/** Hemligheten i grupper om fyra, för den som skriver in den för hand. */
export const grouped = (secret: string) => secret.replace(/(.{4})/g, "$1 ").trim();

// Reservkoder: utan tecken som är lätta att blanda ihop (0/O, 1/I/L).
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const BACKUP_CODES = 10;

export function newBackupCodes(n = BACKUP_CODES): string[] {
  return Array.from({ length: n }, () => {
    const bytes = randomBytes(10);
    const text = Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
    return `${text.slice(0, 5)}-${text.slice(5)}`;
  });
}

/** Så jämförs en reservkod: utan bindestreck och mellanslag, med stora bokstäver. */
export const cleanBackupCode = (input: string) => input.replace(/[\s-]/g, "").toUpperCase();
