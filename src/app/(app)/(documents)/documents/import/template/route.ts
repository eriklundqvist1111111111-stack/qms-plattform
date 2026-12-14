import { writeSheet, xlsxResponse } from "@/core/excel";
import { fieldTitle, TEMPLATE_FIELDS } from "@/modules/documents/import";
import { messages } from "@/modules/documents/messages";
import { requireModule } from "@/modules/guard";

/** En tom mall med rätt rubriker, att fylla i och läsa in (docs/excel.md). */
export async function GET() {
  const user = await requireModule("documents", { admin: true });
  const m = messages[user.lang];
  const columns = TEMPLATE_FIELDS.map((f) => ({ title: fieldTitle(f, m), width: f === "title" || f === "location" ? 40 : 20 }));
  return xlsxResponse(user.lang === "en" ? "documents-template.xlsx" : "dokument-mall.xlsx", writeSheet(m.title, columns, []));
}
