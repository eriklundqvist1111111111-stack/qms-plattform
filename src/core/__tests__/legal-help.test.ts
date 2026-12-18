import { describe, expect, it } from "vitest";
import { HELP, helpFor } from "../help-text";
import { legalText, PRIVACY, TERMS } from "../legal-text";

// Texterna på sidorna Integritet, Villkor och Hjälp (docs/kunder.md): allt finns på båda språken, nycklarna är
// unika, och hjälpen visar bara det som gäller den som läser.
describe("villkor, integritet och hjälp", () => {
  it("varje avsnitt har text på svenska och engelska, och unika nycklar", () => {
    for (const list of [PRIVACY, TERMS]) {
      expect(new Set(list.map((s) => s.key)).size).toBe(list.length);
      for (const s of list) {
        expect(s.title.sv.trim() && s.title.en.trim(), s.key).toBeTruthy();
        expect(s.body.length, s.key).toBeGreaterThan(0);
        for (const p of s.body) expect(p.sv.trim().length > 20 && p.en.trim().length > 20, s.key).toBe(true);
      }
    }
    expect(new Set(HELP.map((h) => h.key)).size).toBe(HELP.length);
    for (const h of HELP) {
      expect(h.q.sv && h.q.en && h.a.sv && h.a.en, h.key).toBeTruthy();
      // En länk har alltid en text, på båda språken.
      expect(!h.href || (!!h.link?.sv && !!h.link?.en), h.key).toBe(true);
    }
  });

  it("integritetssidan säger var uppgifterna finns och vilka underleverantörer som används", () => {
    const all = PRIVACY.flatMap((s) => s.body.map((p) => p.sv)).join(" ");
    for (const word of ["Frankfurt", "Vercel", "Neon", "Resend", "Integritetsskyddsmyndigheten", "personuppgiftsbiträde"]) expect(all, word).toContain(word);
  });

  it("leverantörens namn sätts in i texten, eller ett allmänt ord när det inte är ifyllt", () => {
    expect(legalText("{provider} sköter tjänsten åt {provider}s kunder.", "Skyld AB", "Leverantören")).toBe("Skyld AB sköter tjänsten åt Skyld ABs kunder.");
    expect(legalText("{provider} sköter tjänsten.", "", "Leverantören")).toBe("Leverantören sköter tjänsten.");
  });

  it("hjälpen visar bara det som gäller: påslagna moduler, och den ansvarigas svar bara för den ansvariga", () => {
    const keys = (mods: string[], admin: boolean) => helpFor(mods, admin).map((h) => h.key);
    expect(keys([], false)).toEqual(["borja", "roller", "losenord", "tvasteg", "plan"]);
    expect(keys(["documents"], false)).toContain("dokument");
    expect(keys(["documents"], false)).not.toContain("qr");
    expect(keys(["reports", "compliance"], false)).toEqual(expect.arrayContaining(["qr"]));
    expect(keys(["reports", "compliance"], false)).not.toContain("revisor");
    expect(keys(["reports", "compliance"], true)).toEqual(expect.arrayContaining(["bjuda-in", "moduler", "revisor", "exportera", "sprak"]));
  });
});
