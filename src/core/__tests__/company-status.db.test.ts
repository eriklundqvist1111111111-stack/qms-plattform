import { describe, expect, it } from "vitest";
import { describe as describeEntry } from "../audit-text";
import { setCompanyStatus } from "../company-store";
import { standingOf } from "../company-status";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { placeByCode } from "../place-store";
import { newPlaceCode } from "../places";
import { unscoped, withUnit } from "../scope";
import { audited } from "../audit";
import { auditWords } from "../../modules/audit-words";
import { setUpCompany } from "../../packs/setup";

// Kundens läge mot databasen (docs/kunder.md): ägaren byter läge, det loggas i kundens ändringslogg, ägarens
// anteckning loggas inte, och ett avslutat företag loggas ut och har inga QR-sidor. Körs med `npm run test:db`.
const stamp = Date.now();
const owner = { id: null, name: "Ägaren av tjänsten", email: null };

describe("kundens läge", () => {
  it("byts av ägaren, loggas hos kunden, och ett avslutat företag stängs helt", async () => {
    const made = await setUpCompany({ company: `Läge ${stamp}`, unit: "Enheten", name: "Rut", email: `lage-${stamp}@test.invalid`, pack: "general" });
    if (!made.ok) throw new Error(made.error);
    const company = () => unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId }, include: { ownerNote: true } }));
    expect(await company()).toMatchObject({ status: "ACTIVE", activeUntil: null, ownerNote: null });
    const user = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow());
    await prisma.session.create({ data: { id: `s-${stamp}`, userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) } });
    const place = await withUnit(made.unitId, () => audited(owner, (db) => db.place.create({ data: { name: "Lagret", code: newPlaceCode() } })));

    // Pausad, med en anteckning. Datumet hör inte till läget och sparas inte.
    expect(await setCompanyStatus(owner, made.companyId, { status: "PAUSED", activeUntil: new Date("2027-01-31"), note: "  Faktura 1042 förfallen  " })).toBe(true);
    expect(await company()).toMatchObject({ status: "PAUSED", activeUntil: null, ownerNote: { note: "Faktura 1042 förfallen" } });
    expect(await prisma.session.count({ where: { id: `s-${stamp}` } })).toBe(1);
    expect(await placeByCode(place.code)).not.toBeNull();

    // Prov med en sista dag, och anteckningen tas bort när den lämnas tom.
    await setCompanyStatus(owner, made.companyId, { status: "TRIAL", activeUntil: new Date("2027-01-31"), note: "" });
    const trial = await company();
    expect(trial).toMatchObject({ status: "TRIAL", ownerNote: null });
    expect(standingOf(trial, new Date("2027-01-31T20:00:00Z"))).toBe("trial");
    expect(standingOf(trial, new Date("2027-02-02T00:00:01Z"))).toBe("paused");

    // Avslutad: alla loggas ut, och QR-sidorna finns inte.
    await setCompanyStatus(owner, made.companyId, { status: "CLOSED", activeUntil: null, note: "Sa upp sig" });
    expect(await prisma.session.count({ where: { id: `s-${stamp}` } })).toBe(0);
    expect(await placeByCode(place.code)).toBeNull();
    await setCompanyStatus(owner, made.companyId, { status: "ACTIVE", activeUntil: null, note: "" });
    expect(await placeByCode(place.code)).not.toBeNull();

    // Kundens ändringslogg säger vad som hände, i ägarens namn. Anteckningen står aldrig där.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: made.companyId, tableName: "Company", operation: "UPDATE" }, orderBy: { seq: "asc" } }));
    const told = log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")));
    expect(told.map((t) => t.title)).toEqual(["Företagets konto pausades", "Företagets konto sattes på prov", "Företagets konto avslutades", "Företagets konto slogs på"]);
    expect(told[0]!.changes).toEqual([{ field: "Läge", from: "Aktiv", to: "Pausad" }]);
    expect(log.every((e) => e.actorName === "Ägaren av tjänsten")).toBe(true);
    expect(JSON.stringify(log)).not.toContain("Faktura");
    expect(JSON.stringify(log)).not.toContain("Sa upp sig");
  });

  it("demoföretag och företag som inte finns går inte att byta läge på", async () => {
    const demo = await unscoped(() => prisma.company.findFirst({ where: { isDemo: true } }));
    if (demo) expect(await setCompanyStatus(owner, demo.id, { status: "CLOSED", activeUntil: null, note: "" })).toBe(false);
    expect(await setCompanyStatus(owner, "finns-inte", { status: "PAUSED", activeUntil: null, note: "" })).toBe(false);
  });
});
