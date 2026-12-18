import { writeSheet, xlsxResponse } from "@/core/excel";
import { fieldTitle, TEMPLATE_FIELDS } from "@/modules/equipment/import";
import { messages } from "@/modules/equipment/messages";
import { requireModule } from "@/modules/guard";

/** En tom mall med rätt rubriker, att fylla i och läsa in (docs/utrustning.md). */
export async function GET() {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const columns = TEMPLATE_FIELDS.map((f) => ({ title: fieldTitle(f, m), width: f === "equipment" || f === "note" || f === "location" ? 36 : 18 }));
  return xlsxResponse(user.lang === "en" ? "equipment-history-template.xlsx" : "utrustning-historik-mall.xlsx", writeSheet(m.title, columns, []));
}
