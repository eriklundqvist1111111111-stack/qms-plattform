/**
 * Exporten av allt (docs/kunder.md): en zip-fil med allt ett företag har i appen, för en egen kopia eller en
 * flytt till ett annat system. Excel-filer för människor, samma uppgifter som text (JSON) för datorer,
 * uppladdade filer, bilder och hela ändringsloggen. Hemligheter är aldrig med.
 *
 * Filerna lämnas en i taget (en generator), så att zip-filen kan skickas medan den byggs (src/core/zip.ts).
 */
import { photoBytes } from "./reports/photo-store";
import "server-only";
import type { Company } from "@prisma/client";
import { auditPages, AUDIT_EXPORT_ROWS } from "@/core/audit-store";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { writeSheet } from "@/core/excel";
import { exportJson, exportRow, imageExt } from "@/core/export-rows";
import { openFile } from "@/core/files";
import { fmt, langOf, MESSAGES, type Lang } from "@/core/i18n";
import { SCOPED_MODELS } from "@/core/scoped-models";
import { unscoped, withUnit } from "@/core/scope";
import { warnDaysFor } from "@/core/unit-store";
import { safeFileName, type ZipEntry } from "@/core/zip";
import { auditWords } from "./audit-words";
import { exportsFor } from "./hook-registry";
import { exportColumns } from "./hooks";

/** Perioden för Excel-filerna: allt som finns. */
const FROM = "1990-01-01";
const TO = "2999-12-31";

type Rows = Record<string, unknown>[];
type Finder = { findMany: (args?: object) => Promise<Rows> };
/** Fältet med filens plats i lagret, per tabell. */
const STORAGE_PLACE: Record<string, string> = { StoredFile: "key", DocumentFile: "pathname", EquipmentFile: "pathname" };

const table = (model: string) => (prisma as unknown as Record<string, Finder>)[model.charAt(0).toLowerCase() + model.slice(1)]!;

async function bytesOf(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export type ExportUnit = { id: string; name: string };

/**
 * Alla filer i exporten. `units`: enheterna som ska med (den ansvarigas egna, eller alla när ägaren hämtar).
 * `by`: vem som hämtar, till läs mig-filen.
 */
export async function* exportAllEntries(company: Company, units: ExportUnit[], by: string, now = new Date()): AsyncGenerator<ZipEntry> {
  const lang: Lang = langOf(company.language);
  const core = MESSAGES[lang];
  const x = core.exportAll;
  const today = todayIso(now);
  const root = safeFileName(`${company.name} ${today}`);
  const words = auditWords(core, lang, company.pack);
  const counts: string[] = [];

  // Företaget: namn och inställningar, enheterna och inloggningarna (utan lösenord).
  const accounts = await unscoped(() => prisma.account.findMany({ where: { companyId: company.id }, select: { id: true, email: true, createdAt: true, twoStepAt: true }, orderBy: { createdAt: "asc" } }));
  const allUnits = await unscoped(() => prisma.unit.findMany({ where: { companyId: company.id }, orderBy: { createdAt: "asc" } }));
  yield { path: `${root}/${x.companyFile}.json`, data: exportJson([{ company: exportRow(company as unknown as Record<string, unknown>), units: allUnits, accounts }]) };
  const logo = await unscoped(() => prisma.companyLogo.findUnique({ where: { companyId: company.id } }));
  if (logo) yield { path: `${root}/${x.logoFile}.${imageExt(logo.type)}`, data: new Uint8Array(logo.data) };

  for (const unit of units) {
    const dir = `${root}/${safeFileName(unit.name)}`;
    let rows = 0;
    let files = 0;

    // 1. Excel, som i revisionsmappen men utan gräns i tid.
    const sheets = await withUnit(unit.id, async () => exportsFor(company, { lang, from: FROM, to: TO, warnDays: await warnDaysFor(unit.id), pack: company.pack }));
    for (const s of sheets) yield { path: `${dir}/${x.excelDir}/${safeFileName(s.name)}.xlsx`, data: writeSheet(s.name, s.columns, s.rows) };

    // 2. Samma uppgifter för datorer: en fil per tabell. Bilderna skrivs som egna filer längre ner.
    for (const model of SCOPED_MODELS) {
      const found = await withUnit(unit.id, () => table(model).findMany(model === "ReportPhoto" ? { select: { id: true, reportId: true, type: true, createdAt: true } } : undefined));
      if (found.length === 0) continue;
      rows += found.length;
      // Var en fil ligger i fillagringen lämnas aldrig ut (docs/fillagring.md): filerna själva kommer med längre ner.
      const place = STORAGE_PLACE[model];
      yield { path: `${dir}/${x.dataDir}/${model}.json`, data: exportJson(place ? found.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== place))) : found) };
    }

    // 3. Uppladdade filer, i en mapp per dokument och version.
    const uploaded = await withUnit(unit.id, () => prisma.documentFile.findMany({ select: { label: true, name: true, pathname: true }, orderBy: { createdAt: "asc" } }));
    for (const f of uploaded) {
      const stream = await openFile(f.pathname);
      if (!stream) continue;
      files++;
      yield { path: `${dir}/${x.filesDir}/${safeFileName(f.label)}/${safeFileName(f.name)}`, data: await bytesOf(stream) };
    }

    // 4. Bilderna till avvikelserna, en i taget.
    const photos = await withUnit(unit.id, () => prisma.reportPhoto.findMany({ select: { id: true, reportId: true, type: true }, orderBy: { createdAt: "asc" } }));
    for (const p of photos) {
      const photo = await withUnit(unit.id, () => prisma.reportPhoto.findUnique({ where: { id: p.id }, select: { data: true, key: true } }));
      const bytes = photo ? await photoBytes(photo) : null;
      if (!bytes) continue;
      files++;
      yield { path: `${dir}/${x.photosDir}/${p.reportId}/${p.id}.${imageExt(p.type)}`, data: bytes };
    }

    // 5. Ändringsloggen som går att läsa, en fil per 5 000 rader.
    let part = 0;
    for await (const page of auditPages({ companyId: company.id, unitId: unit.id }, { gte: new Date(0), lt: new Date(now.getTime() + 86_400_000) }, words, AUDIT_EXPORT_ROWS)) {
      part++;
      const name = `${x.logName} ${part}`;
      yield { path: `${dir}/${x.logDir}/${name}.xlsx`, data: writeSheet(name, exportColumns(x.logCols, [8, 18, 24, 60, 90]), page.map((r) => [r.seq, r.at, r.who, r.title, r.changes.map((c) => `${c.field}: ${c.from} → ${c.to}`).join("\n")])) };
    }
    counts.push(fmt(x.readmeUnit, { unit: unit.name, sheets: sheets.length, rows, files }));
  }

  // Ändringsloggen som den är sparad, med fingeravtrycken i kedjan (docs/andringslogg.md), för hela företaget.
  let after = 0;
  for (let part = 1; ; part++) {
    const page = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: company.id, seq: { gt: after } }, orderBy: { seq: "asc" }, take: AUDIT_EXPORT_ROWS }));
    if (page.length === 0) break;
    after = page[page.length - 1]!.seq;
    yield { path: `${root}/${x.logDir}/${x.logRaw} ${part}.json`, data: `${JSON.stringify(page, null, 1)}\n` };
    if (page.length < AUDIT_EXPORT_ROWS) break;
  }

  yield { path: `${root}/${x.readmeName}.txt`, data: [fmt(x.readmeTitle, { company: company.name }), fmt(x.readmeBy, { by, day: today }), "", x.readmeIntro, "", ...x.readmeParts.split("|"), "", x.readmeUnits, ...counts.map((c) => `- ${c}`), "", x.readmeSecrets, ""].join("\r\n") };
}

/** Filnamnet på zip-filen. */
export function exportAllName(company: { name: string }, now = new Date()): string {
  return `${safeFileName(company.name)}-${todayIso(now)}.zip`;
}
