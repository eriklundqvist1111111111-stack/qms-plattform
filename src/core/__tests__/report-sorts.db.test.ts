import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { exportsFor } from "../../modules/hook-registry";
import { sortByKey } from "../../modules/reports/content-for";
import { createReport, setTodo } from "../../modules/reports/report-write";
import { todoState } from "../../modules/reports/rules";
import { setUpCompany } from "../../packs/setup";

// Rapportens sorter mot databasen: sorten sparas på ärendet, Att göra bockas av, och sorten står i
// revisionsmappen och ändringsloggen. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

describe("en barnolycka i en förskola", () => {
  it("har sorten på ärendet, och Att göra bockas av punkt för punkt", async () => {
    const made = await setUpCompany({ company: `Sort1 ${stamp}`, unit: "Förskolan", name: "Rut", email: `sort1-${stamp}@test.invalid`, pack: "preschool" });
    if (!made.ok) throw new Error(made.error);
    const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
    const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
    const sort = sortByKey("forskola-barnolycka")!;
    const keys = sort.todo.map((t) => t.key);
    const report = await run((db) => createReport(db, { text: "Barn A ramlade från gungan och fick en bula.", reporterName: "Kim", source: "qr", kind: sort.key, place: null, photos: [] }));
    const plain = await run((db) => createReport(db, { text: "Grinden går inte att stänga.", reporterName: "Kim", source: "qr", place: null, photos: [] }));
    const get = () => withUnit(made.unitId, () => prisma.report.findFirstOrThrow({ where: { id: report.id }, select: { kind: true, todoDone: true } }));
    expect(await get()).toEqual({ kind: "forskola-barnolycka", todoDone: [] });

    // En punkt som inte finns i sortens lista går inte att bocka av.
    expect(await run((db) => setTodo(db, report.id, keys, "hittepa", true))).toBe(false);
    expect(await run((db) => setTodo(db, report.id, keys, "forsakring", true))).toBe(true);
    expect(await run((db) => setTodo(db, report.id, keys, "vardnadshavare", true))).toBe(true);
    // Punkterna sparas i listans ordning, och samma läge sparas inte om.
    expect((await get()).todoDone).toEqual(["vardnadshavare", "forsakring"]);
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: made.companyId, tableName: "Report" } }));
    const before = await logged();
    await run((db) => setTodo(db, report.id, keys, "forsakring", true));
    expect(await logged()).toBe(before);
    expect(todoState(sort.todo, (await get()).todoDone)).toEqual({ done: 2, total: 3, complete: false });
    await run((db) => setTodo(db, report.id, keys, "utskriven", true));
    expect(todoState(sort.todo, (await get()).todoDone).complete).toBe(true);
    await run((db) => setTodo(db, report.id, keys, "forsakring", false));
    expect((await get()).todoDone).toEqual(["vardnadshavare", "utskriven"]);

    // Revisionsmappen har sortens namn. Ett ärende utan sort är en avvikelse.
    const files = await withUnit(made.unitId, () => exportsFor(row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: row.pack }));
    const file = files.find((f) => f.module === "reports")!;
    expect(file.rows.map((r) => [r[0], r[2]])).toEqual([[report.number, "Barnolycka"], [plain.number, "Avvikelse"]]);

    // Ändringsloggen säger vilken sort det är, och vad som bockades av.
    const words = auditWords(MESSAGES.sv, "sv", row.pack);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: made.companyId, tableName: "Report" }, orderBy: { seq: "asc" } }));
    const texts = log.map((e) => describeEntry(e, words));
    expect(texts[0]!.changes).toContainEqual({ field: "Sort", from: "", to: "Barnolycka" });
    expect(texts[2]!.changes).toEqual([{ field: "Att göra", from: "–", to: "Anmäld till försäkringsbolaget" }]);

    // Spärren: en annan enhet kan inte bocka av något på ärendet.
    const other = await setUpCompany({ company: `Sort2 ${stamp}`, unit: "Förskolan", name: "Eva", email: `sort2-${stamp}@test.invalid`, pack: "preschool" });
    if (!other.ok) throw new Error(other.error);
    expect(await withUnit(other.unitId, () => audited(actor, (db) => setTodo(db, report.id, keys, "forsakring", true)))).toBe(false);
    expect((await get()).todoDone).toEqual(["vardnadshavare", "utskriven"]);
    // Sist: ärendena tas om hand, så att de inte står som nya i andra testers påminnelser.
    await run((db) => db.report.updateMany({ data: { status: "DONE", closedAt: new Date() } }));
  });
});
