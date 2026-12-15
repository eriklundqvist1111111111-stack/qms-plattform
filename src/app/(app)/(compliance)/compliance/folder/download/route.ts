import { redirect } from "next/navigation";
import { auditBetween, AUDIT_EXPORT_MAX } from "@/core/audit-store";
import { todayIso } from "@/core/dates";
import { writeSheet } from "@/core/excel";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { safeFileName, zipFiles, zipResponse } from "@/core/zip";
import { auditWords } from "@/modules/audit-words";
import { listHtml, periodSchema, readme } from "@/modules/compliance/folder";
import { messages } from "@/modules/compliance/messages";
import { warnDaysFor } from "@/modules/compliance/store";
import { requireModule } from "@/modules/guard";
import { exportsFor } from "@/modules/hook-registry";
import { exportColumns, exportRange } from "@/modules/hooks";
import { MODULES } from "@/modules/registry";
import { listsFor } from "../../load";

/**
 * Revisionsmappen (docs/revision.md) som en zip-fil: kravlistorna, en Excel-fil för varje del av appen som
 * är på, och ändringsloggen för perioden. Bara den ansvariga. Perioden kommer från adressen och kontrolleras.
 */
export async function GET(req: Request) {
  const user = await requireModule("compliance", { admin: true });
  const { m: core, lang } = await getT();
  const m = messages[lang];
  const today = todayIso();
  const params = new URL(req.url).searchParams;
  const period = periodSchema(today).safeParse({ from: params.get("from") ?? "", to: params.get("to") ?? "" });
  if (!period.success) redirect("/compliance/folder?error=period");
  const { from, to } = period.data;

  const moduleName = (k: string) => (k === "compliance" ? m.planModule : (MODULES.find((x) => x.key === k)?.menu.label[lang] ?? k));
  const [{ lists }, exported, log] = await Promise.all([
    listsFor(user, lang),
    withUnit(user.unitId, async () => exportsFor(user, { lang, from, to, warnDays: await warnDaysFor(user.unitId), pack: user.pack })),
    auditBetween(user, exportRange({ from, to }), auditWords(core, lang, user.pack)),
  ]);

  const dir = safeFileName(`${m.zipName} ${user.companyName} ${from} ${to}`);
  const files: Record<string, Uint8Array | string> = {};
  // Två filer får inte heta likadant: den andra får en siffra efter namnet.
  const unique = (path: string, ext: string) => {
    let name = path;
    for (let n = 2; `${dir}/${name}.${ext}` in files; n++) name = `${path} ${n}`;
    return `${dir}/${name}.${ext}`;
  };

  const listNames: string[] = [];
  for (const l of lists) {
    const name = safeFileName(l.list.name[lang]);
    listNames.push(name);
    files[unique(`${m.listsDir}/${name}`, "html")] = listHtml(l, { m, lang, company: user.companyName, unit: user.unitName, day: today, moduleName });
  }

  const sheets = [
    ...exported,
    {
      name: m.exLog,
      columns: exportColumns(m.exLogCols, [8, 18, 24, 60, 90]),
      rows: log.rows.map((r) => [r.seq, r.at, r.who, r.title, r.changes.map((c) => fmt(m.exLogChange, { field: c.field, from: c.from, to: c.to })).join("; ") || null]),
    },
  ];
  const listed: { name: string; rows: number }[] = [];
  for (const s of sheets) {
    const name = safeFileName(s.name);
    const path = unique(name, "xlsx");
    files[path] = writeSheet(s.name, s.columns, s.rows);
    listed.push({ name: path.slice(dir.length + 1, -".xlsx".length), rows: s.rows.length });
  }

  files[`${dir}/${safeFileName(m.readmeName)}.txt`] = readme({ m, company: user.companyName, unit: user.unitName, from, to, day: today, by: user.name, lists: listNames, files: listed, logMore: log.more ? AUDIT_EXPORT_MAX : null });
  return zipResponse(`${lang === "en" ? "audit-folder" : "revisionsmapp"}-${from}-${to}.zip`, zipFiles(files));
}
