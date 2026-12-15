import { describe, expect, it } from "vitest";
import { describe as text, type AuditEntry, type AuditWords } from "../audit-text";
import { MESSAGES } from "../i18n";

const words = (lang: "sv" | "en"): AuditWords => {
  const m = MESSAGES[lang];
  return { m: m.audit, roles: m.roles, languages: { SV: "Svenska", EN: "English" }, onOff: { on: m.common.on, off: m.common.off }, moduleName: (k) => (k === "example" ? "Exempelmodul" : k) };
};
const sv = words("sv");
const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown, context: unknown = null): AuditEntry => ({ tableName, operation, oldData, newData, context });

describe("ändringsloggens texter", () => {
  it("en ny åtgärd: meningen, utan förvalda värden och utan att upprepa titeln", () => {
    const t = text(entry("Action", "INSERT", null, { id: "a", unitId: "u", title: "Byt stegen", why: null, source: "manual", priority: 2, responsibleId: "p", dueDate: "2026-12-23T11:00:00", doneAt: null }, { responsible: "Johan Berg" }), sv);
    expect(t.title).toBe('Lade till åtgärden "Byt stegen"');
    expect(t.changes).toEqual([
      { field: "Ansvarig", from: "", to: "Johan Berg" },
      { field: "Klar senast", from: "", to: "2026-12-23" },
    ]);
  });

  it("en avbockad åtgärd", () => {
    const before = { id: "a", title: "Byt stegen", doneAt: null, doneComment: null, responsibleId: "p" };
    const t = text(entry("Action", "UPDATE", before, { ...before, doneAt: "2026-12-14T12:01:00", doneComment: "Ny stege köpt." }, { responsible: "Johan Berg", oldResponsible: "Johan Berg" }), sv);
    expect(t.title).toBe('Bockade av åtgärden "Byt stegen"');
    expect(t.changes).toEqual([
      { field: "Klar", from: "–", to: "2026-12-14 13:01" },
      { field: "Kommentar", from: "–", to: "Ny stege köpt." },
    ]);
  });

  it("ny ansvarig visas med namn", () => {
    const row = { id: "a", title: "Byt stegen", responsibleId: "p1" };
    const t = text(entry("Action", "UPDATE", row, { ...row, responsibleId: "p2" }, { responsible: "Anna Ek", oldResponsible: "Johan Berg" }), sv);
    expect(t.title).toBe('Ändrade åtgärden "Byt stegen"');
    expect(t.changes).toEqual([{ field: "Ansvarig", from: "Johan Berg", to: "Anna Ek" }]);
  });

  it("en modul som slås på visas med namn", () => {
    const row = { id: "c", name: "Lindqvist", language: "SV", modules: [] as string[], isDemo: true };
    const t = text(entry("Company", "UPDATE", row, { ...row, modules: ["example"] }), sv);
    expect(t.title).toBe("Ändrade företagets inställningar");
    expect(t.changes).toEqual([{ field: "Moduler", from: "inga", to: "Exempelmodul" }]);
  });

  it("språket och rollen visas i klartext, och på engelska", () => {
    const en = words("en");
    const company = { id: "c", name: "Lindqvist", language: "SV", modules: [] as string[] };
    expect(text(entry("Company", "UPDATE", company, { ...company, language: "EN" }), en).changes).toEqual([{ field: "Language", from: "Svenska", to: "English" }]);
    expect(text(entry("User", "INSERT", null, { id: "u", name: "Rut Sand", role: "READER", active: true, accountId: "x" }, { email: "rut@demo.invalid" }), en)).toEqual({ title: "Added Rut Sand (Reader)", changes: [] });
  });

  it("avstängd och påsatt användare", () => {
    const u = { id: "u", name: "Johan Berg", role: "STAFF", active: true };
    expect(text(entry("User", "UPDATE", u, { ...u, active: false }), sv)).toEqual({ title: "Stängde av Johan Berg", changes: [{ field: "Inloggning", from: "På", to: "Av" }] });
    expect(text(entry("User", "UPDATE", { ...u, active: false }, u), sv).title).toBe("Satte på Johan Berg igen");
  });

  it("lösenordet visas aldrig, bara att det ändrades", () => {
    const acc = { id: "a", email: "kim@test.invalid", companyId: "c" };
    const t = text(entry("Account", "UPDATE", acc, { ...acc, password: "changed" }), sv);
    expect(t.title).toBe("kim@test.invalid valde ett lösenord");
    expect(t.changes).toEqual([{ field: "Lösenord", from: "–", to: "ändrat" }]);
  });

  it("en inbjudan visar vem den gäller", () => {
    expect(text(entry("Invitation", "INSERT", null, { id: "i", userId: "u", expiresAt: "2026-12-21T12:00:00" }, { user: "Kim Ek", email: "kim@test.invalid" }), sv)).toEqual({
      title: "Skapade en inbjudan till Kim Ek",
      changes: [{ field: "Länken gäller till", from: "", to: "2026-12-21 13:00" }],
    });
    expect(text(entry("Invitation", "DELETE", { id: "i", userId: "u" }, null, null), sv).title).toBe("Inbjudan till någon gäller inte längre");
  });

  it("ett svar i guiden visas med frågans text, och åtgärden med guiden som källa", () => {
    const w: AuditWords = { ...sv, guideQuestion: (k) => (k === "risker.bedomning" ? "Har ni bedömt riskerna?" : k), packName: (k) => (k === "general" ? "Allmänt företag" : k) };
    const row = { id: "g", unitId: "u", questionKey: "risker.bedomning", value: "NO", answeredById: "p", createdAt: "2026-12-15T08:00:00", updatedAt: "2026-12-15T08:00:00" };
    expect(text(entry("GuideAnswer", "INSERT", null, row), w)).toEqual({ title: 'Svarade Nej på frågan "Har ni bedömt riskerna?" i guiden', changes: [] });
    expect(text(entry("GuideAnswer", "UPDATE", row, { ...row, value: "UNSURE", updatedAt: "2026-12-16T08:00:00" }), w)).toEqual({
      title: 'Ändrade svaret på frågan "Har ni bedömt riskerna?" i guiden',
      changes: [{ field: "Svar", from: "Nej", to: "Vet inte" }],
    });
    // Utan paketens ord visas nyckeln.
    expect(text(entry("GuideAnswer", "INSERT", null, { ...row, value: "YES" }), sv).title).toBe('Svarade Ja på frågan "risker.bedomning" i guiden');
    const action = text(entry("Action", "INSERT", null, { id: "a", title: "Gör en riskbedömning", source: "guide", sourceKey: "risker.bedomning", priority: 1 }, {}), w);
    expect(action.changes).toContainEqual({ field: "Källa", from: "", to: "Kom igång-guiden" });
    expect(text(entry("Company", "INSERT", null, { id: "c", name: "Lindens", pack: "general" }), w).changes).toContainEqual({ field: "Paket", from: "", to: "Allmänt företag" });
  });

  it("en okänd tabell får en enkel mening", () => {
    expect(text(entry("Future", "INSERT", null, { id: "f" }), sv).title).toBe("INSERT i Future");
  });
});
