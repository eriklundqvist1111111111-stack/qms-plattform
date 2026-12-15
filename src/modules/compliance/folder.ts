/**
 * Revisionsmappen (docs/revision.md): perioden, kravlistan som en fristående sida, och textfilen som säger
 * vad mappen innehåller. Rena funktioner, så att de går att testa utan databas.
 */
import { z } from "zod";
import { addMonths, isIsoDate } from "@/core/dates";
import type { AuditRow } from "@/core/audit-store";
import type { Cell } from "@/core/excel";
import { fmt, type Lang } from "@/core/i18n";
import type { ComplianceMessages } from "./messages";
import { statusLabel } from "./rules";
import type { LoadedList } from "./store";

/** Mappen gäller högst så här många år. */
export const FOLDER_MAX_YEARS = 5;

/** Det senaste året, till och med i dag. */
export function defaultPeriod(today: string): { from: string; to: string } {
  return { from: addMonths(today, -12), to: today };
}

/** Perioden: första dagen före den sista, den sista inte i framtiden, och högst fem år. */
export function periodSchema(today: string) {
  return z
    .object({ from: z.string().refine(isIsoDate), to: z.string().refine(isIsoDate) })
    .refine((v) => isIsoDate(v.from) && isIsoDate(v.to) && v.from <= v.to && v.to <= today && addMonths(v.from, FOLDER_MAX_YEARS * 12) >= v.to);
}

/**
 * Ändringsloggen som filer till mappen: en fil för varje bit av loggen, äldst först. En kort logg blir en
 * fil med loggens namn, en lång blir flera med nummer (Ändringslogg 1, Ändringslogg 2). Finns det fler
 * bitar än `maxFiles` tas resten inte med, och `more` säger det.
 */
export async function logFiles(pages: AsyncIterable<AuditRow[]>, m: ComplianceMessages, maxFiles: number): Promise<{ files: { name: string; rows: Cell[][] }[]; more: boolean }> {
  const parts: Cell[][][] = [];
  let more = false;
  for await (const page of pages) {
    if (parts.length === maxFiles) {
      more = true;
      break;
    }
    parts.push(page.map((r) => [r.seq, r.at, r.who, r.title, r.changes.map((c) => fmt(m.exLogChange, { field: c.field, from: c.from, to: c.to })).join("; ") || null]));
  }
  if (parts.length === 0) parts.push([]);
  return { files: parts.map((rows, i) => ({ name: parts.length === 1 ? m.exLog : `${m.exLog} ${i + 1}`, rows })), more };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Kravlistan som en fristående sida (HTML), som går att öppna och skriva ut utan appen: krav för krav, med
 * läge, underlag och egna bedömningar. All text skrivs som text, aldrig som kod.
 */
export function listHtml(loaded: LoadedList, opts: { m: ComplianceMessages; lang: Lang; company: string; unit: string; day: string; source: (e: { module: string; key: string }) => string }): string {
  const { m, lang } = opts;
  const { list, groups, summary } = loaded;
  const body = groups
    .map((g) => {
      const rows = g.rows
        .map((r) => {
          const lines = [
            ...r.evidence.map((e) => fmt(m.evidenceLine, { module: opts.source(e), text: e.text })),
            ...(r.own?.note ? [fmt(m.printOwn, { note: r.own.note })] : []),
            ...(r.own ? [fmt(m.printBy, { name: r.own.judgedByName || m.someone, day: r.own.judgedAt })] : []),
          ];
          return `<tr><td class="ref">${esc(r.req.ref)}</td><td><p>${esc(r.req.text[lang])}</p>${lines.map((l) => `<p class="small">${esc(l)}</p>`).join("")}</td><td class="status">${esc(statusLabel(r.status, m))}</td></tr>`;
        })
        .join("\n");
      return `<h2>${esc(g.title[lang])}</h2>\n<table>\n${rows}\n</table>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(list.name[lang])}</title>
<style>
body { font-family: system-ui, sans-serif; line-height: 1.45; max-width: 60rem; margin: 2rem auto; padding: 0 1rem; }
h1 { font-size: 1.6rem; margin-bottom: 0.25rem; }
h2 { font-size: 1.15rem; margin-top: 1.75rem; }
table { border-collapse: collapse; width: 100%; }
td { border-top: 1px solid; padding: 0.5rem 0.5rem 0.5rem 0; vertical-align: top; }
td.ref { white-space: nowrap; width: 4rem; }
td.status { white-space: nowrap; width: 8rem; font-weight: 600; }
p { margin: 0 0 0.25rem; }
.small { font-size: 0.875rem; }
</style>
</head>
<body>
<h1>${esc(list.name[lang])}</h1>
<p>${esc(fmt(m.printLead, { company: opts.company, unit: opts.unit, day: opts.day }))}</p>
<p class="small">${esc(fmt(m.sourceLine, { source: list.source[lang] }))}</p>
<p><strong>${esc(fmt(m.summary, summary))}</strong></p>
${body}
</body>
</html>
`;
}

/** Textfilen överst i mappen: vad den är, perioden, och vilka filer som finns med hur många rader. */
export function readme(opts: { m: ComplianceMessages; company: string; unit: string; from: string; to: string; day: string; by: string; lists: string[]; files: { name: string; rows: number }[]; logParts: number; logMore: number | null }): string {
  const { m } = opts;
  return [
    fmt(m.readmeTitle, { company: opts.company, unit: opts.unit }),
    "",
    fmt(m.readmePeriod, { from: opts.from, to: opts.to }),
    fmt(m.readmeMade, { day: opts.day, name: opts.by }),
    "",
    m.readmeHow,
    m.folderOnly,
    "",
    m.readmeFiles,
    ...opts.lists.map((l) => `- ${m.listsDir}/${l}.html`),
    ...opts.files.map((f) => `- ${fmt(m.readmeRows, { file: `${f.name}.xlsx`, n: f.rows })}`),
    ...(opts.logParts > 1 ? ["", fmt(m.readmeLogParts, { n: opts.logParts })] : []),
    ...(opts.logMore ? [...(opts.logParts > 1 ? [] : [""]), fmt(m.readmeLogMore, { n: opts.logMore })] : []),
    "",
  ].join("\r\n");
}
