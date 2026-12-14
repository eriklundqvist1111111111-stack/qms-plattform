import { fromIso, todayIso } from "@/core/dates";
import { writeSheet, xlsxResponse } from "@/core/excel";
import { withUnit } from "@/core/scope";
import { fieldTitle, TEMPLATE_FIELDS } from "@/modules/documents/import";
import { messages } from "@/modules/documents/messages";
import { registerRows, warnDaysFor } from "@/modules/documents/store";
import { requireModule } from "@/modules/guard";

/** Registret som Excel-fil (docs/excel.md): de gällande versionerna, med samma kolumner som går att läsa in. */
export async function GET() {
  const user = await requireModule("documents");
  const m = messages[user.lang];
  const rows = await withUnit(user.unitId, async () => registerRows(await warnDaysFor(user.unitId), m));
  const widths: Record<string, number> = { code: 14, title: 44, area: 18, type: 16, version: 10, signedAt: 13, validMonths: 20, owner: 22, location: 36 };
  const columns = [...TEMPLATE_FIELDS.map((f) => ({ title: fieldTitle(f, m), width: widths[f] })), { title: m.colReview, width: 16 }, { title: m.colStatus, width: 16 }];
  const cells = [...rows]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((r) => [r.code, r.title, r.area, r.type, r.version, fromIso(r.signedAt), r.validMonths, r.owner, r.location, fromIso(r.reviewAt), r.status.label]);
  return xlsxResponse(`${user.lang === "en" ? "documents" : "dokument"}-${todayIso()}.xlsx`, writeSheet(m.title, columns, cells));
}
