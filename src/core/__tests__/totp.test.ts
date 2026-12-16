import { describe, expect, it } from "vitest";
import { cleanBackupCode, codeAt, codeFor, counterAt, fromBase32, grouped, matchCode, newBackupCodes, newSecret, otpauthUrl, toBase32 } from "../totp";

// Hemligheten i standardens exempel (RFC 6238, bilaga B): texten "12345678901234567890".
const RFC = toBase32(Buffer.from("12345678901234567890"));

describe("koderna till tvåstegsinloggningen", () => {
  it("räknar som standardens exempel (RFC 6238, SHA1, de sex sista siffrorna)", () => {
    expect(RFC).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(codeAt(RFC, 59_000)).toBe("287082");
    expect(codeAt(RFC, 1111111109_000)).toBe("081804");
    expect(codeAt(RFC, 1111111111_000)).toBe("050471");
    expect(codeAt(RFC, 1234567890_000)).toBe("005924");
    expect(codeAt(RFC, 2000000000_000)).toBe("279037");
    expect(codeAt(RFC, 20000000000_000)).toBe("353130");
  });

  it("base32 går fram och tillbaka, även med mellanslag och små bokstäver", () => {
    const secret = newSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(toBase32(fromBase32(secret))).toBe(secret);
    expect(fromBase32(grouped(secret).toLowerCase()).equals(fromBase32(secret))).toBe(true);
    expect(() => fromBase32("inte base32!")).toThrow();
  });

  it("godtar koden nu, steget före och steget efter, men inget annat", () => {
    const now = 1_700_000_000_000;
    const c = counterAt(now);
    expect(matchCode(RFC, codeFor(RFC, c), now)).toBe(c);
    expect(matchCode(RFC, codeFor(RFC, c - 1), now)).toBe(c - 1);
    expect(matchCode(RFC, codeFor(RFC, c + 1), now)).toBe(c + 1);
    expect(matchCode(RFC, codeFor(RFC, c - 2), now)).toBeNull();
    expect(matchCode(RFC, codeFor(RFC, c + 2), now)).toBeNull();
    // Som appen visar den, med mellanslag.
    const code = codeFor(RFC, c);
    expect(matchCode(RFC, `${code.slice(0, 3)} ${code.slice(3)}`, now)).toBe(c);
    for (const bad of ["", "12345", "1234567", "abcdef", "12345a"]) expect(matchCode(RFC, bad, now)).toBeNull();
  });

  it("samma kod går inte att använda en gång till", () => {
    const now = 1_700_000_000_000;
    const c = counterAt(now);
    expect(matchCode(RFC, codeFor(RFC, c), now, c)).toBeNull();
    expect(matchCode(RFC, codeFor(RFC, c - 1), now, c)).toBeNull();
    expect(matchCode(RFC, codeFor(RFC, c + 1), now, c)).toBe(c + 1);
  });

  it("adressen i QR-koden har det apparna behöver", () => {
    expect(otpauthUrl("QMS", "rut@exempel.se", "ABC")).toBe("otpauth://totp/QMS:rut%40exempel.se?secret=ABC&issuer=QMS&algorithm=SHA1&digits=6&period=30");
  });

  it("reservkoderna är tio, olika och lätta att skriva av", () => {
    const codes = newBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
    expect(cleanBackupCode(" abcde-fgh23 ")).toBe("ABCDEFGH23");
  });
});
