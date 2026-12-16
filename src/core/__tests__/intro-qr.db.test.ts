import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { newPlaceCode } from "../places";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { competenceContent } from "../../modules/competence/content-for";
import { introLabels, QR_MAX_PER_HOUR } from "../../modules/competence/intro-qr";
import { introQrOn, loadIntroRuns, tooManyIntroRuns } from "../../modules/competence/store";
import { addIntroRun, removeIntroRun, setIntroQr } from "../../modules/competence/write";
import { exportsFor, moduleFacts, placeLinksFor } from "../../modules/hook-registry";
import { setUpCompany } from "../../packs/setup";

// Introduktionen via QR-kod mot databasen (listan för vikarier och nya): avstängd från början, valet på
// platsens QR-kod, den som har gått igenom listan, guiden, revisionsmappen, ändringsloggen och spärren
// mellan enheter. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

async function company(name: string, pack: "preschool" | "general" = "preschool") {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const place = await run((db) => db.place.create({ data: { name: "Hallen", code: newPlaceCode() } }));
  const links = async (c = row) => (await placeLinksFor({ id: place.id, code: place.code, unitId: made.unitId, company: c }, "sv")).map((l) => l.label);
  const points = introLabels(competenceContent(row.pack).intro, "sv");
  return { ...made, row, run, place, links, points };
}

describe("introduktionen via QR-kod", () => {
  it("är avstängd från början, och valet finns på platsens QR-kod först när den ansvariga slår på den", async () => {
    const c = await company("Intro1");
    expect(await withUnit(c.unitId, () => introQrOn())).toBe(false);
    expect(await c.links()).not.toContain("Jag är ny här");
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("competence.qr");

    await c.run((db) => setIntroQr(db, true));
    expect(await withUnit(c.unitId, () => introQrOn())).toBe(true);
    expect(await c.links()).toContain("Jag är ny här");
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).toContain("competence.qr");
    // Är Kompetens avstängd finns inte valet, även om inställningen står kvar.
    expect(await c.links({ ...c.row, modules: c.row.modules.filter((k) => k !== "competence") })).not.toContain("Jag är ny här");

    // Samma läge en gång till sparas inte om.
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "CompetenceSetup" } }));
    await c.run((db) => setIntroQr(db, true));
    expect(await logged()).toBe(1);
    await c.run((db) => setIntroQr(db, false));
    expect(await c.links()).not.toContain("Jag är ny här");
    expect(await logged()).toBe(2);
  });

  it("den som har gått igenom listan står med namn, dag och punkterna som de stod, i mappen och i loggen", async () => {
    const c = await company("Intro2");
    const other = await company("Intro3", "general");
    // Förskolan har fjorton punkter: de som passar av modulens, och sju egna.
    expect([c.points.length, other.points.length]).toEqual([14, 9]);
    expect(c.points.map((p) => p.label)).toContain("Vet att barns namn aldrig skrivs i appen: barn A och barn B");
    await c.run((db) => setIntroQr(db, true));
    const labels = c.points.map((p) => p.label);
    await c.run((db) => addIntroRun(db, { name: "Kim Vikarie", points: labels, placeName: "Hallen", now: new Date(Date.now() - 3_600_000 * 30) }));
    await c.run((db) => addIntroRun(db, { name: "Alex Ny", points: labels, placeName: "Hallen" }));
    const runs = await withUnit(c.unitId, () => loadIntroRuns());
    expect(runs.map((r) => [r.name, r.points.length, r.placeName])).toEqual([["Alex Ny", 14, "Hallen"], ["Kim Vikarie", 14, "Hallen"]]);

    const files = (company = c) => withUnit(company.unitId, () => exportsFor(company.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: company.row.pack }));
    const file = (await files()).find((f) => f.name === "Introduktioner via QR-koden")!;
    expect(file.rows.map((r) => [r[1], r[2], r[3]])).toEqual([["Kim Vikarie", 14, "Hallen"], ["Alex Ny", 14, "Hallen"]]);
    for (const r of file.rows) expect(r.length).toBe(file.columns.length);
    // Har ingen gått igenom listan under perioden finns ingen fil.
    expect((await files(other)).some((f) => f.name === "Introduktioner via QR-koden")).toBe(false);

    // Skyddet mot skräp: högst tjugo i timmen.
    expect(await withUnit(c.unitId, () => tooManyIntroRuns())).toBe(false);
    await c.run(async (db) => {
      await db.introRun.createMany({ data: Array.from({ length: QR_MAX_PER_HOUR }, (_, i) => ({ name: `Skräp ${i}` })) });
    });
    expect(await withUnit(c.unitId, () => tooManyIntroRuns())).toBe(true);
    expect(await withUnit(c.unitId, () => tooManyIntroRuns(new Date(Date.now() + 61 * 60_000)))).toBe(false);

    // Spärren: den andra enheten ser ingenting, och kan inte ta bort något.
    expect(await withUnit(other.unitId, () => loadIntroRuns())).toEqual([]);
    expect(await withUnit(other.unitId, () => introQrOn())).toBe(false);
    await other.run((db) => removeIntroRun(db, runs[0]!.id));
    expect((await withUnit(c.unitId, () => loadIntroRuns(100))).some((r) => r.name === "Alex Ny")).toBe(true);
    await c.run((db) => removeIntroRun(db, runs[0]!.id));
    expect((await withUnit(c.unitId, () => loadIntroRuns(100))).some((r) => r.name === "Alex Ny")).toBe(false);

    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: { in: ["IntroRun", "CompetenceSetup"] } }, orderBy: { seq: "asc" } }));
    const texts = log.map((e) => describeEntry(e, words));
    expect(texts.map((t) => t.title).filter((t) => !t.startsWith("Skräp"))).toEqual([
      "Slog på introduktionen via QR-kod", "Kim Vikarie gick igenom introduktionen via QR-koden", "Alex Ny gick igenom introduktionen via QR-koden",
      "Tog bort Alex Ny ur listan över introduktioner via QR-koden",
    ]);
    expect(texts[1]!.changes).toEqual(expect.arrayContaining([{ field: "Punkter", from: "", to: "14" }, { field: "Plats", from: "", to: "Hallen" }]));
  });
});
