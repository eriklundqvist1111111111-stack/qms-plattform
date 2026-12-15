import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { complianceContent } from "../../modules/compliance/content-for";
import { activeLists } from "../../modules/compliance/rules";
import { chosenLists, loadLists } from "../../modules/compliance/store";
import { crisisContent } from "../../modules/crisis/content-for";
import { contactSchema, shownRoutines } from "../../modules/crisis/rules";
import { loadCrisis } from "../../modules/crisis/store";
import { addContact, adoptPlan } from "../../modules/crisis/write";
import { evidenceFor, moduleFacts } from "../../modules/hook-registry";
import { riskAreas } from "../../modules/risks/areas";
import { guideAreas } from "../../packs/guide-for";
import { setUpCompany } from "../../packs/setup";

// Paketet Förskola mot databasen: en förskola läggs upp med sina moduler, guidens frågor, riskbedömningen,
// krisplanens rutiner och kravlistan inför tillsyn, som får underlag från krisplanen. Körs med
// `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };

async function preschool(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Förskolan", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "preschool" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  return { ...made, row, admin, run };
}

describe("en förskola läggs upp", () => {
  it("med paketets moduler, guidens frågor, riskerna, krisplanens rutiner och kravlistan inför tillsyn", async () => {
    const c = await preschool("Forskola1");
    expect(c.row.pack).toBe("preschool");
    expect(c.row.modules).toEqual(["reports", "abuse", "excursions", "checks", "risks", "workenv", "fire", "crisis", "competence", "compliance", "documents", "year"]);
    expect(guideAreas(c.row).map((a) => [a.slug, a.questions.length])).toEqual([["ansvar", 4], ["arbetsmiljo", 5], ["risker", 4], ["brandskydd", 7], ["avvikelser", 4], ["barnens-trygghet", 8], ["appen", 4]]);
    expect(riskAreas(c.row.pack).flatMap((a) => a.questions)).toHaveLength(49);
    // Dokumentens områden kommer från paketet.
    expect((await withUnit(c.unitId, () => prisma.documentArea.findMany({ orderBy: { name: "asc" } }))).map((a) => a.name)).toEqual(["Arbetsmiljö", "Barnens trygghet", "Brandskydd"]);

    // Krisplanen har förskolans fem rutiner, med ett barn som saknas först.
    const routines = shownRoutines(crisisContent(c.row.pack), (await withUnit(c.unitId, () => loadCrisis())).saved, "sv");
    expect(routines.map((r) => r.title)).toEqual(["Ett barn saknas", "Det brinner", "En allvarlig olycka eller akut sjukdom", "Hot eller våld", "Dödsfall eller svår sjukdom"]);

    // Kravlistorna: arbetsmiljön och listan inför tillsyn är med från början. ISO 9001 är ett val.
    const all = complianceContent(c.row.pack).lists;
    expect(all.map((l) => l.key)).toEqual(["sam", "iso9001", "forskola"]);
    const lists = async () => withUnit(c.unitId, async () => loadLists(activeLists(all, await chosenLists()), await evidenceFor(c.row, { lang: "sv", warnDays: 30, pack: c.row.pack })));
    const first = await lists();
    expect(first.map((l) => l.list.key)).toEqual(["sam", "forskola"]);
    expect(first[1]!.rows).toHaveLength(20);
    const status = async (key: string) => (await lists())[1]!.rows.find((r) => r.req.key === key)!.status;
    // Inget är gjort än: krisplanen och planen mot kränkande behandling saknas, och det appen inte ser
    // (ventilationen) är inte bedömt. Att inget är rapporterat är inget fel: det kravet får ses över för hand.
    expect([await status("forskola.krisplan"), await status("forskola.plan"), await status("forskola.krankning"), await status("forskola.ovk")]).toEqual(["missing", "missing", "review", "none"]);

    // Krisplanen fastställs: kravet får sitt underlag, och guiden ser både krisplanen och rutinen för ett barn som saknas.
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("crisis.adopted");
    await c.run((db) => addContact(db, contactSchema.parse({ label: "Rektor Rut", phone: "070-174 06 31" })));
    expect(await c.run((db) => adoptPlan(db, { id: c.admin.id, name: c.admin.name }))).toBe("ok");
    expect(await status("forskola.krisplan")).toBe("ok");
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).toContain("crisis.adopted");
    const evidence = (await withUnit(c.unitId, () => evidenceFor(c.row, { lang: "sv", warnDays: 30, pack: c.row.pack }))).get("crisis.plan")!;
    expect(evidence.text).toMatch(/med rutiner: 5 och egna nummer: 1\.$/);
  });
});
