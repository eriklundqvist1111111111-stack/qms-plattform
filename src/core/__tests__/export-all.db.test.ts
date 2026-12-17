import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { unzipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { fromIso } from "../dates";
import { prisma } from "../db";
import { newPathname, saveLocalFile } from "../files";
import { MESSAGES } from "../i18n";
import { createInvitation } from "../invitations";
import { unscoped, withUnit } from "../scope";
import { zipStream } from "../zip";
import { auditWords } from "../../modules/audit-words";
import { attachFile, ownerOf } from "../../modules/documents/files";
import { exportAllEntries, exportAllName } from "../../modules/export-all";
import { adminUnits, allUnits, markExported } from "../../modules/export-units";
import { createReport, withRetry } from "../../modules/reports/report-write";
import { setUpCompany } from "../../packs/setup";

// Exporten av allt mot databasen (docs/kunder.md): allt är med, inga hemligheter är med, och ett annat företags
// uppgifter är inte med. Lagringen är en mapp på datorn i testerna. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const pdf = new TextEncoder().encode("%PDF-1.4 påhittad rutin");
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const text = (b: Uint8Array) => new TextDecoder().decode(b);

beforeAll(async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN;
  process.env.FILE_STORE_DIR = await mkdtemp(path.join(tmpdir(), "qms-export-"));
});

async function company(name: string, pack = "preschool") {
  const email = `${name.toLowerCase()}-${stamp}@test.invalid`;
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Förskolan Eken", name: "Rut Rektor", email, pack });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  return { ...made, email, run, admin, row: () => unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } })) };
}

describe("exporten av allt", () => {
  it("har allt företaget har lagt in, och inga hemligheter", async () => {
    const c = await company("Export1");
    const other = await company("Export2");
    await other.run((db) => db.action.create({ data: { title: "Det andra företagets hemliga åtgärd" } }));

    // Något i varje sorts fil: en åtgärd, ett dokument med en uppladdad fil, en avvikelse med en bild, och en länk med nyckel.
    await c.run((db) => db.action.create({ data: { title: "Byt batteri i brandvarnaren" } }));
    const version = await c.run(async (db) => {
      const area = await db.documentArea.findFirstOrThrow();
      const type = await db.documentType.findFirstOrThrow();
      const doc = await db.document.create({ data: { code: "RUT-1", title: "Rutin vid brand", areaId: area.id, typeId: type.id } });
      return db.documentVersion.create({ data: { documentId: doc.id, version: "2", validMonths: 12, signedAt: fromIso("2026-06-01"), reviewAt: fromIso("2027-06-01") } });
    });
    const pathname = newPathname(c.unitId, ownerOf(version.id), "Rutin vid brand.pdf");
    expect(await saveLocalFile(pathname, pdf)).toBe(true);
    expect(await c.run((db) => attachFile(db, c.unitId, { id: c.admin.id, name: c.admin.name }, version.id, pathname, "Rutin vid brand.pdf"))).not.toBe("gone");
    const report = await withUnit(c.unitId, () => withRetry(() => audited(actor, (db) => createReport(db, { text: "Olja på golvet", reporterName: "", source: "qr", place: null, photos: [{ type: "image/png", data: png }] }))));
    const token = await c.run((db) => createInvitation(db, c.admin.id));

    const row = await c.row();
    const units = await allUnits(c.companyId);
    expect(units).toEqual([{ id: c.unitId, name: "Förskolan Eken" }]);
    expect(await adminUnits(c.admin.accountId, c.companyId)).toEqual(units);
    expect(await adminUnits(c.admin.accountId, other.companyId)).toEqual([]);
    await markExported({ id: c.admin.id, name: c.admin.name, email: c.email }, units);
    const out = unzipSync(new Uint8Array(await new Response(zipStream(exportAllEntries(row, units, "Rut Rektor"))).arrayBuffer()));
    const paths = Object.keys(out);
    const root = paths[0]!.split("/")[0]!;
    expect(root.startsWith(`Export1 ${stamp} `)).toBe(true);
    expect(exportAllName(row)).toMatch(new RegExp(`^Export1 ${stamp}-\\d{4}-\\d{2}-\\d{2}\\.zip$`));
    const unit = `${root}/Förskolan Eken`;
    const json = (p: string) => JSON.parse(text(out[p]!)) as Record<string, unknown>[];

    // Företaget, utan lösenord.
    const [info] = json(`${root}/Företaget.json`) as [{ company: Record<string, unknown>; units: unknown[]; accounts: Record<string, unknown>[] }];
    expect(info.company.name).toBe(`Export1 ${stamp}`);
    expect(info.units).toHaveLength(1);
    expect(info.accounts.map((a) => a.email)).toEqual([c.email]);
    expect(info.accounts[0]).not.toHaveProperty("passwordHash");

    // Excel, data, filen, bilden och ändringsloggen.
    expect(paths.filter((p) => p.startsWith(`${unit}/Excel/`)).length).toBeGreaterThan(3);
    expect(paths).toContain(`${unit}/Excel/Dokument.xlsx`);
    expect(json(`${unit}/Data/Action.json`).map((a) => a.title)).toContain("Byt batteri i brandvarnaren");
    expect(json(`${unit}/Data/Document.json`).map((d) => d.code)).toEqual(["RUT-1"]);
    expect(json(`${unit}/Data/Report.json`).map((r) => r.text)).toEqual(["Olja på golvet"]);
    expect(json(`${unit}/Data/ReportPhoto.json`)).toEqual([expect.objectContaining({ reportId: report.id, type: "image/png" })]);
    expect(json(`${unit}/Data/ReportPhoto.json`)[0]).not.toHaveProperty("data");
    expect(out[`${unit}/Filer/RUT-1 version 2/Rutin-vid-brand.pdf`] ?? out[paths.find((p) => p.startsWith(`${unit}/Filer/`))!]).toEqual(pdf);
    const photo = paths.find((p) => p.startsWith(`${unit}/Bilder/${report.id}/`))!;
    expect(photo.endsWith(".png")).toBe(true);
    expect(out[photo]).toEqual(png);
    expect(paths).toContain(`${unit}/Ändringslogg/Ändringslogg 1.xlsx`);
    const raw = json(`${root}/Ändringslogg/andringslogg 1.json`);
    expect(raw.length).toBe(await unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId } })));
    expect(raw[0]).toHaveProperty("hash");
    const readme = text(out[`${root}/LÄS MIG.txt`]!);
    expect(readme).toContain(`Allt som Export1 ${stamp} har i appen`);
    expect(readme).toContain("av Rut Rektor.");
    expect(readme).toContain("Förskolan Eken:");

    // Inga hemligheter i någon textfil utom loggens egna fingeravtryck, och inget från det andra företaget.
    const account = await prisma.account.findUniqueOrThrow({ where: { email: c.email } });
    const invitation = await withUnit(c.unitId, () => prisma.invitation.findFirstOrThrow());
    expect(json(`${unit}/Data/Invitation.json`)[0]).not.toHaveProperty("tokenHash");
    for (const p of paths.filter((x) => x.endsWith(".json") || x.endsWith(".txt"))) {
      const body = text(out[p]!);
      expect(body, p).not.toContain(invitation.tokenHash);
      expect(body, p).not.toContain(token);
      if (account.passwordHash) expect(body, p).not.toContain(account.passwordHash);
      expect(body, p).not.toContain("Det andra företagets hemliga åtgärd");
      if (!p.includes("andringslogg")) expect(body, p).not.toMatch(/"(passwordHash|tokenHash|fixTokenHash|phoneKeyHash|codeHash|secret)"/);
    }

    // Ändringsloggen säger vem som hämtade ut uppgifterna.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Unit", operation: "UPDATE" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => [e.actorName, describeEntry(e, auditWords(MESSAGES.sv, "sv", "preschool")).title])).toEqual([["Rut Rektor", "Hämtade ut alla uppgifter för Förskolan Eken"]]);
  }, 60_000);
});
