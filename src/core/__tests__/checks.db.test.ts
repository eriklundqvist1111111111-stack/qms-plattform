import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCompany } from "../accounts";
import { audited, type Actor } from "../audit";
import { toIso, todayIso } from "../dates";
import { prisma } from "../db";
import { newPlaceCode } from "../places";
import { withUnit } from "../scope";
import { messages } from "../../modules/checks/messages";
import { nextDate, readResults, type Result } from "../../modules/checks/rules";
import { saveRun, type RunInput } from "../../modules/checks/run-write";
import { checklistRows, counts, qrChecklists } from "../../modules/checks/store";
import { issueReceiver, placeLinksFor } from "../../modules/hook-registry";

// Checklistor och protokoll mot databasen: vad en brist blir, spärren och QR-koden. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
let a = { companyId: "", unitId: "" };
let b = { companyId: "", unitId: "" };
let place = { id: "", name: "Lagret", code: "" };
let list = { id: "", name: "Veckokontroll", interval: "w1" };
const items = ["Gafflarna är hela", "Bromsen fungerar", "Inget läckage"];
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

beforeAll(async () => {
  const first = await createCompany(actor, `Kontroll A ${stamp}`, "Enhet A", { isDemo: true, modules: ["reports", "checks"] });
  a = { companyId: first.company.id, unitId: first.unit.id };
  const second = await createCompany(actor, `Kontroll B ${stamp}`, "Enhet B", { isDemo: true, modules: ["checks"] });
  b = { companyId: second.company.id, unitId: second.unit.id };
  await withUnit(a.unitId, () =>
    audited(actor, async (db) => {
      const p = await db.place.create({ data: { name: "Lagret", code: newPlaceCode() } });
      place = { id: p.id, name: p.name, code: p.code };
      const c = await db.checklist.create({ data: { name: "Veckokontroll", items, interval: "w1", nextAt: new Date("2026-01-05T00:00:00Z"), placeId: p.id, viaQr: true } });
      list = { id: c.id, name: c.name, interval: c.interval };
    }),
  );
});

afterAll(async () => {
  await audited(actor, (db) => db.company.deleteMany({ where: { id: { in: [a.companyId, b.companyId] } } }));
  await prisma.$disconnect();
});

const answers = (issue: number | null): Result[] => items.map((text, i) => ({ text, result: i === issue ? "issue" : "ok", note: i === issue ? "Olja under truck 2" : "" }));
const input = (extra: Partial<RunInput>): RunInput => ({ checklist: { ...list, place: { id: place.id, name: place.name } }, results: answers(null), photos: new Map(), note: "", by: { id: null, name: "Kim" }, source: "qr", lang: "sv", receive: null, ...extra });

describe("en genomförd kontroll", () => {
  it("sparar protokollet och flyttar nästa gång, räknat från i dag", async () => {
    const run = await withUnit(a.unitId, () => audited(actor, (db) => saveRun(db, input({ note: "Allt bra." }))));
    expect(run.issues).toBe(0);
    const saved = await withUnit(a.unitId, () => prisma.checkRun.findUniqueOrThrow({ where: { id: run.id } }));
    expect(saved).toMatchObject({ checklistName: "Veckokontroll", doneByName: "Kim", doneById: null, source: "qr", placeName: "Lagret", note: "Allt bra." });
    expect(readResults(saved.results)).toEqual(answers(null));
    const next = await withUnit(a.unitId, () => prisma.checklist.findUniqueOrThrow({ where: { id: list.id } }));
    expect(toIso(next.nextAt)).toBe(nextDate(todayIso(), "w1"));
    // Protokollet står i ändringsloggen som en rad, med svaren.
    const log = await prisma.auditLog.findFirstOrThrow({ where: { companyId: a.companyId, tableName: "CheckRun", rowId: run.id } });
    expect(readResults((log.newData as { results: unknown }).results)).toHaveLength(3);
  });

  it("en brist blir ett ärende med bild när avvikelserna är på", async () => {
    const receive = issueReceiver({ isDemo: true, modules: ["reports", "checks"] });
    expect(receive).not.toBeNull();
    const run = await withUnit(a.unitId, () => audited(actor, (db) => saveRun(db, input({ results: answers(2), photos: new Map([[2, { type: "image/png", data: png }]]), receive }))));
    expect(run.issues).toBe(1);
    const results = readResults((await withUnit(a.unitId, () => prisma.checkRun.findUniqueOrThrow({ where: { id: run.id } }))).results);
    expect(results[2]!.issue).toMatchObject({ kind: "reports", label: "Ärende 1" });
    const report = await withUnit(a.unitId, () => prisma.report.findUniqueOrThrow({ where: { id: results[2]!.issue!.id }, include: { photos: true } }));
    expect(report).toMatchObject({ text: "Brist vid kontrollen Veckokontroll: Inget läckage. Olja under truck 2", placeName: "Lagret", reporterName: "Kim", source: "qr", status: "NEW" });
    expect(report.photos).toHaveLength(1);
    expect(await withUnit(a.unitId, () => prisma.action.count({ where: { source: "checks" } }))).toBe(0);
  });

  it("utan avvikelserna blir bristen en åtgärd i handlingsplanen", async () => {
    expect(issueReceiver({ isDemo: true, modules: ["checks"] })).toBeNull();
    // Samma checklista en gång till, nu som om avvikelsemodulen var avstängd.
    const run = await withUnit(a.unitId, () => audited(actor, (db) => saveRun(db, input({ results: answers(1), by: { id: null, name: "Lo" } }))));
    const results = readResults((await withUnit(a.unitId, () => prisma.checkRun.findUniqueOrThrow({ where: { id: run.id } }))).results);
    expect(results[1]!.issue).toMatchObject({ kind: "action", label: "Åtgärd i handlingsplanen" });
    const action = await withUnit(a.unitId, () => prisma.action.findUniqueOrThrow({ where: { id: results[1]!.issue!.id } }));
    expect(action).toMatchObject({ title: "Bromsen fungerar: Olja under truck 2", why: "Brist vid kontrollen Veckokontroll", source: "checks", sourceKey: list.id });
  });

  it("listan visar läget, och en annan enhet ser ingenting", async () => {
    const rows = await withUnit(a.unitId, () => checklistRows(30, messages.sv));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "Veckokontroll", place: "Lagret", items: 3 });
    expect(counts(rows)).toEqual({ all: 1, late: 0, soon: 1, planned: 0 });
    expect(await withUnit(b.unitId, () => checklistRows(30, messages.sv))).toEqual([]);
    expect(await withUnit(b.unitId, () => prisma.checkRun.count())).toBe(0);
    expect((await withUnit(b.unitId, () => audited(actor, (db) => db.checklist.updateMany({ where: { id: list.id }, data: { name: "Kapad" } })))).count).toBe(0);
  });
});

describe("kontroller via platsens QR-kod", () => {
  const p = () => ({ id: place.id, unitId: a.unitId, code: place.code });

  it("QR-koden visar kontrollen bara när platsen har en som är upplagd för QR", async () => {
    expect((await withUnit(a.unitId, () => qrChecklists(place.id))).map((c) => c.name)).toEqual(["Veckokontroll"]);
    const both = await placeLinksFor({ ...p(), company: { isDemo: true, modules: ["reports", "checks"] } }, "sv");
    expect(both.map((l) => l.href)).toEqual([`/r/${place.code}`, `/k/${place.code}`]);
    // En avstängd checklista, eller en som inte är upplagd för QR, ger ingen knapp: då går man rakt till rapporten.
    await withUnit(a.unitId, () => audited(actor, (db) => db.checklist.update({ where: { id: list.id }, data: { viaQr: false } })));
    expect((await placeLinksFor({ ...p(), company: { isDemo: true, modules: ["reports", "checks"] } }, "sv")).map((l) => l.key)).toEqual(["reports"]);
    await withUnit(a.unitId, () => audited(actor, (db) => db.checklist.update({ where: { id: list.id }, data: { viaQr: true, active: false } })));
    expect(await withUnit(a.unitId, () => qrChecklists(place.id))).toEqual([]);
    expect(await placeLinksFor({ ...p(), company: { isDemo: true, modules: ["checks"] } }, "sv")).toEqual([]);
  });
});
