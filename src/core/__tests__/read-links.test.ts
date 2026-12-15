import { describe, expect, it } from "vitest";
import { describe as describeEntry, type AuditEntry, type AuditWords } from "../audit-text";
import { MESSAGES } from "../i18n";
import { READ_LINK_MAX_DAYS, readLinkSchema, readLinkState } from "../read-links";

const now = new Date("2026-12-15T10:00:00Z");
const m = MESSAGES.sv;
const words: AuditWords = { m: m.audit, roles: m.roles, languages: { SV: "Svenska", EN: "English" }, onOff: { on: "På", off: "Av" }, moduleName: (k) => k };

describe("läslänkens läge", () => {
  it("gäller till tiden går ut eller den återkallas", () => {
    expect(readLinkState({ expiresAt: new Date("2026-12-16T10:00:00Z"), revokedAt: null }, now)).toBe("active");
    expect(readLinkState({ expiresAt: now, revokedAt: null }, now)).toBe("expired");
    expect(readLinkState({ expiresAt: new Date("2026-12-01T10:00:00Z"), revokedAt: null }, now)).toBe("expired");
    // En återkallad länk är återkallad, även om tiden inte har gått ut.
    expect(readLinkState({ expiresAt: new Date("2027-01-01T10:00:00Z"), revokedAt: new Date("2026-12-10T10:00:00Z") }, now)).toBe("revoked");
  });

  it("länken har ett namn och gäller mellan en och nittio dagar", () => {
    expect(readLinkSchema.parse({ name: "  Maria Berg, Certifiering AB ", days: "14" })).toEqual({ name: "Maria Berg, Certifiering AB", days: 14 });
    const error = (fields: Record<string, unknown>) => {
      const r = readLinkSchema.safeParse({ name: "Maria Berg", days: "7", ...fields });
      return r.success ? "" : r.error.issues[0]!.message;
    };
    expect(error({ name: "M" })).toBe("errName");
    for (const days of ["0", String(READ_LINK_MAX_DAYS + 1), "1.5", "", "en vecka", "365"]) expect(error({ days }), days).toBe("errDays");
    expect(error({ days: String(READ_LINK_MAX_DAYS) })).toBe("");
  });
});

describe("ändringsloggen", () => {
  const entry = (operation: string, oldData: unknown, newData: unknown): AuditEntry => ({ tableName: "ReadLink", operation, oldData, newData, context: null });
  const link = { name: "Maria Berg", expiresAt: "2026-12-29T10:00:00.000", revokedAt: null, uses: 0, lastUsedAt: null, createdByName: "Anna" };

  it("säger när en länk skapas, öppnas och återkallas", () => {
    expect(describeEntry(entry("INSERT", null, link), words).title).toBe("Skapade en läslänk till Maria Berg");
    expect(describeEntry(entry("UPDATE", link, { ...link, uses: 1, lastUsedAt: "2026-12-15T10:00:00.000" }), words).title).toBe("Läslänken till Maria Berg öppnades");
    expect(describeEntry(entry("UPDATE", link, { ...link, revokedAt: "2026-12-16T10:00:00.000" }), words).title).toBe("Återkallade läslänken till Maria Berg");
    expect(describeEntry(entry("DELETE", link, null), words).title).toBe("Tog bort läslänken till Maria Berg");
  });

  it("visar hur länge länken gäller och vem som skapade den, med ord", () => {
    const fields = describeEntry(entry("INSERT", null, link), words).changes.map((c) => c.field);
    expect(fields).toContain("Länken gäller till");
    expect(fields).toContain("Skapad av");
    // Namnet står redan i meningen.
    expect(fields).not.toContain("Namn");
  });
});
