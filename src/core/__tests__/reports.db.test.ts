import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCompany } from "../accounts";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { placeByCode } from "../place-store";
import { newPlaceCode } from "../places";
import { withUnit } from "../scope";
import { createReport, readPhotos, withRetry } from "../../modules/reports/report-write";
import { MAX_QR_REPORTS_PER_10_MIN } from "../../modules/reports/rules";
import { hashToken } from "../tokens";
import { createFixLink, removeFixLink, reportByFixToken, useFixLink } from "../../modules/reports/fix-link";
import { FIX_LINK_DAYS } from "../../modules/reports/rules";
import { reportCounts, reportRows, reportSettings, tooManyQrReports } from "../../modules/reports/store";

// Platser, ärenden och bilder mot databasen: spärren, löpnumret och gränsen. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
let a = { companyId: "", unitId: "" };
let b = { companyId: "", unitId: "" };
let placeA = { id: "", name: "Lagret", code: "" };

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const report = (text: string, extra: Partial<Parameters<typeof createReport>[1]> = {}) => ({ text, reporterName: "", source: "qr" as const, place: null, photos: [], ...extra });

beforeAll(async () => {
  const first = await createCompany(actor, `Rapport A ${stamp}`, "Enhet A", { isDemo: true, modules: ["reports"] });
  a = { companyId: first.company.id, unitId: first.unit.id };
  const second = await createCompany(actor, `Rapport B ${stamp}`, "Enhet B", { isDemo: true });
  b = { companyId: second.company.id, unitId: second.unit.id };
  const p = await withUnit(a.unitId, () => audited(actor, (db) => db.place.create({ data: { name: "Lagret", code: newPlaceCode() } })));
  placeA = { id: p.id, name: p.name, code: p.code };
});

afterAll(async () => {
  await audited(actor, (db) => db.company.deleteMany({ where: { id: { in: [a.companyId, b.companyId] } } }));
  await prisma.$disconnect();
});

describe("platsen bakom en QR-kod", () => {
  it("hittas på koden och säger vilken enhet det gäller", async () => {
    const place = await placeByCode(placeA.code);
    expect(place).toMatchObject({ id: placeA.id, name: "Lagret", unitId: a.unitId, unitName: "Enhet A", lang: "sv", company: { isDemo: true, modules: ["reports"] } });
  });

  it("en okänd kod, en konstig kod och en avstängd plats ger ingenting", async () => {
    expect(await placeByCode(newPlaceCode())).toBeNull();
    expect(await placeByCode("' OR 1=1 --")).toBeNull();
    await withUnit(a.unitId, () => audited(actor, (db) => db.place.updateMany({ where: { id: placeA.id }, data: { active: false } })));
    expect(await placeByCode(placeA.code)).toBeNull();
    await withUnit(a.unitId, () => audited(actor, (db) => db.place.updateMany({ where: { id: placeA.id }, data: { active: true } })));
    expect(await placeByCode(placeA.code)).not.toBeNull();
  });

  it("en annan enhet varken ser eller kan ändra platsen", async () => {
    expect(await withUnit(b.unitId, () => prisma.place.count())).toBe(0);
    expect((await withUnit(b.unitId, () => audited(actor, (db) => db.place.updateMany({ where: { id: placeA.id }, data: { name: "Kapad" } })))).count).toBe(0);
  });
});

describe("ärenden", () => {
  const save = (unitId: string, r: Parameters<typeof createReport>[1]) => withUnit(unitId, () => withRetry(() => audited(actor, (db) => createReport(db, r))));

  it("får löpnummer per enhet, och platsens namn följer med", async () => {
    const first = await save(a.unitId, report("Olja på golvet", { place: placeA, reporterName: "Kim" }));
    const second = await save(a.unitId, report("Trasig lampa", { source: "app" }));
    const other = await save(b.unitId, report("En annan enhets ärende"));
    expect([first.number, second.number, other.number]).toEqual([1, 2, 1]);
    const saved = await withUnit(a.unitId, () => prisma.report.findUniqueOrThrow({ where: { id: first.id } }));
    expect(saved).toMatchObject({ status: "NEW", placeName: "Lagret", placeId: placeA.id, source: "qr", reporterName: "Kim" });
  });

  it("samma rapport skickad två gånger blir ett ärende", async () => {
    const clientId = "3f2b8c1e-7a4d-4e9b-9c1a-0d5e6f7a8b9c";
    const once = await save(a.unitId, report("Skickad från en mobil utan täckning", { clientId }));
    const twice = await save(a.unitId, report("Skickad från en mobil utan täckning", { clientId }));
    expect(twice).toEqual(once);
    // Samma id på en annan enhet är ett annat ärende.
    expect((await save(b.unitId, report("Annan enhet", { clientId }))).id).not.toBe(once.id);
  });

  it("flera rapporter på en gång får olika nummer", async () => {
    const many = await Promise.all(Array.from({ length: 5 }, (_, i) => save(a.unitId, report(`Samtidigt ${i}`))));
    expect(new Set(many.map((r) => r.number)).size).toBe(5);
  });

  it("ett nummer återanvänds aldrig, inte ens när det senaste ärendet tas bort", async () => {
    const last = await save(a.unitId, report("Skickat av misstag"));
    await withUnit(a.unitId, () => audited(actor, (db) => db.report.delete({ where: { id: last.id } })));
    const next = await save(a.unitId, report("Nästa ärende"));
    expect(next.number).toBe(last.number + 1);
    // Räkneverket hör till enheten och loggas inte.
    expect(await withUnit(b.unitId, () => prisma.reportCounter.findFirst())).toMatchObject({ last: 2 });
    expect(await prisma.auditLog.count({ where: { companyId: a.companyId, tableName: "ReportCounter" } })).toBe(0);
  });

  it("bilderna sparas med ärendet, loggas inte och syns bara för enheten", async () => {
    const r = await save(a.unitId, report("Med bild", { photos: [{ type: "image/png", data: png }] }));
    const photos = await withUnit(a.unitId, () => prisma.reportPhoto.findMany({ where: { reportId: r.id } }));
    expect(photos).toHaveLength(1);
    expect(photos[0]!.type).toBe("image/png");
    expect(await withUnit(b.unitId, () => prisma.reportPhoto.findFirst({ where: { id: photos[0]!.id } }))).toBeNull();
    expect(await prisma.auditLog.count({ where: { companyId: a.companyId, tableName: "ReportPhoto" } })).toBe(0);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { companyId: a.companyId, tableName: "Report", rowId: r.id } });
    expect(log).toMatchObject({ operation: "INSERT", actorName: "Test", unitId: a.unitId });
  });

  it("det som inte är en bild tas inte emot", async () => {
    const file = (bytes: Uint8Array, name = "bild.jpg") => new File([Buffer.from(bytes)], name, { type: "image/jpeg" });
    expect(await readPhotos([file(png)])).toEqual([{ type: "image/png", data: png }]);
    expect(await readPhotos([file(new TextEncoder().encode("<svg onload=alert(1)>"))])).toBe("errPhoto");
    expect(await readPhotos([file(new Uint8Array(1_600_000).fill(0xff))])).toBe("errPhotoBig");
    // Högst tre bilder: resten hoppas över.
    expect(await readPhotos([file(png), file(png), file(png), file(png)])).toHaveLength(3);
    expect(await readPhotos(["inte en fil"])).toEqual([]);
  });

  it("listan visar det som väntar först, och antalen stämmer", async () => {
    const rows = await withUnit(a.unitId, () => reportRows("open"));
    const first = rows[rows.length - 1]!;
    await withUnit(a.unitId, () => audited(actor, (db) => db.report.update({ where: { id: first.id }, data: { status: "DONE" } })));
    const counts = await withUnit(a.unitId, () => reportCounts());
    expect(counts.DONE).toBe(1);
    expect(counts.open).toBe(rows.length - 1);
    expect((await withUnit(a.unitId, () => reportRows("open"))).some((r) => r.id === first.id)).toBe(false);
    expect((await withUnit(a.unitId, () => reportRows("DONE"))).map((r) => r.id)).toEqual([first.id]);
    expect(await withUnit(b.unitId, () => reportCounts())).toMatchObject({ open: 2, DONE: 0 });
  });

  it("engångslänken: bara hashen sparas, den fungerar en gång och bara medan ärendet är öppet", async () => {
    const now = new Date();
    const r = await save(a.unitId, report("Läckande kran i köket"));
    const make = (id: string, at = now) => withUnit(a.unitId, () => audited(actor, (db) => createFixLink(db, id, at)));
    const first = (await make(r.id))!;
    const saved = await withUnit(a.unitId, () => prisma.report.findUniqueOrThrow({ where: { id: r.id } }));
    expect(saved.fixTokenHash).toBe(hashToken(first));
    expect(saved.fixLinkUntil!.getTime() - now.getTime()).toBe(FIX_LINK_DAYS * 86_400_000);
    // Ändringsloggen har aldrig nyckeln eller hashen, bara att ärendet har en länk.
    const log = await prisma.auditLog.findMany({ where: { companyId: a.companyId, tableName: "Report", rowId: r.id }, orderBy: { seq: "asc" } });
    expect(JSON.stringify(log)).not.toContain(first);
    expect(JSON.stringify(log)).not.toContain(saved.fixTokenHash);
    expect(log.at(-1)!.newData).toMatchObject({ fixLink: true });

    expect((await reportByFixToken(first, now))?.id).toBe(r.id);
    expect(await reportByFixToken("fel-nyckel", now)).toBeNull();
    expect(await reportByFixToken(first, new Date(now.getTime() + 15 * 86_400_000))).toBeNull();
    // En ny länk gör den gamla ogiltig.
    const second = (await make(r.id))!;
    expect(await reportByFixToken(first, now)).toBeNull();

    const fix = (token: string) => withUnit(a.unitId, () => audited({ id: null, name: "Rör-Olle (via länk)", email: null }, (db) => useFixLink(db, token, { name: "Rör-Olle", fix: "Bytte packningen", cause: "" }, now)));
    expect(await fix(first)).toBe(false);
    expect(await fix(second)).toBe(true);
    const fixed = await withUnit(a.unitId, () => prisma.report.findUniqueOrThrow({ where: { id: r.id } }));
    expect(fixed).toMatchObject({ status: "VERIFY", fix: "Bytte packningen", cause: "", fixedByName: "Rör-Olle", fixedById: null, fixTokenHash: null, fixLinkUntil: null });
    // Länken är förbrukad, och ett ärende som inte är öppet får ingen ny.
    expect(await fix(second)).toBe(false);
    expect(await reportByFixToken(second, now)).toBeNull();
    expect(await make(r.id)).toBeNull();
    // En annan enhet kan varken skapa eller ta bort länken.
    const open = await save(a.unitId, report("Öppet ärende"));
    expect(await withUnit(b.unitId, () => audited(actor, (db) => createFixLink(db, open.id)))).toBeNull();
    const kept = (await make(open.id))!;
    await withUnit(b.unitId, () => audited(actor, (db) => removeFixLink(db, open.id)));
    expect((await reportByFixToken(kept, now))?.id).toBe(open.id);
    await withUnit(a.unitId, () => audited(actor, (db) => removeFixLink(db, open.id)));
    expect(await reportByFixToken(kept, now)).toBeNull();
  });

  it("kundreklamationen har kund och ordernummer, och inställningarna gäller bara enheten", async () => {
    const c = await save(a.unitId, report("Fel antal i leveransen", { source: "app", kind: "complaint", customer: "Nordbygg AB", orderNo: "4512" }));
    expect(await withUnit(a.unitId, () => prisma.report.findUniqueOrThrow({ where: { id: c.id } }))).toMatchObject({ kind: "complaint", customer: "Nordbygg AB", orderNo: "4512" });
    expect(await withUnit(a.unitId, () => reportSettings())).toEqual({ verifyByOther: false, followUpDays: 14 });
    await withUnit(a.unitId, () => audited(actor, (db) => db.reportSettings.create({ data: { verifyByOther: true } })));
    expect(await withUnit(a.unitId, () => reportSettings())).toEqual({ verifyByOther: true, followUpDays: 14 });
    expect(await withUnit(b.unitId, () => reportSettings())).toEqual({ verifyByOther: false, followUpDays: 14 });
  });

  it("för många rapporter via QR på kort tid stoppas, men bara för den enheten", async () => {
    expect(await withUnit(a.unitId, () => tooManyQrReports())).toBe(false);
    const have = await withUnit(a.unitId, () => prisma.report.count({ where: { source: "qr" } }));
    for (let i = have; i < MAX_QR_REPORTS_PER_10_MIN; i++) await save(a.unitId, report(`Fyllnad ${i}`));
    expect(await withUnit(a.unitId, () => tooManyQrReports())).toBe(true);
    expect(await withUnit(b.unitId, () => tooManyQrReports())).toBe(false);
    // Tio minuter senare är gränsen nollställd.
    expect(await withUnit(a.unitId, () => tooManyQrReports(new Date(Date.now() + 11 * 60_000)))).toBe(false);
  });
});
