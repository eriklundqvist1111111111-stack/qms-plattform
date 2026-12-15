import { audited } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { clientIdOf, measuredTime } from "@/core/offline-input";
import { placeByCode } from "@/core/place-store";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { formObject } from "@/core/form";
import { messages } from "@/modules/abuse/messages";
import { firstError, reportSchema } from "@/modules/abuse/rules";
import { tooManyQrCases } from "@/modules/abuse/store";
import { createCase } from "@/modules/abuse/write";
import { MODULES } from "@/modules/registry";

const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * En rapport om kränkande behandling via platsens QR-kod, utan inloggning (docs/krankande-behandling.md).
 * Enheten och platsen kommer från platsens kod, aldrig från mobilen. Mobilen skickar hit direkt, eller i
 * efterhand ur sin kö när nätet har varit borta: då följer tiden med, och samma rapport sparas bara en gång.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: messages.sv.errSave }, 400);
  }
  const place = await placeByCode(String(form.get("code") ?? ""));
  if (!place || !isModuleOn(MODULES, place.company, "abuse")) return json({ error: messages.sv.errGone }, 404);
  const m = messages[place.lang];
  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return json({ saved: true, must: false }, 200);
  const parsed = reportSchema.safeParse(formObject(form));
  if (!parsed.success) return json({ error: firstError(parsed.error, m) }, 400);
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (name.length < 2) return json({ error: m.errReporter }, 400);
  const now = new Date();
  const done = await withUnit(place.unitId, async () => {
    if (await tooManyQrCases(now)) return null;
    const input = { text: parsed.data.text, serious: parsed.data.serious, byStaff: parsed.data.byStaff, place: { id: place.id, name: place.name }, by: { id: null, name }, source: "qr" as const, clientId: clientIdOf(form.get("clientId")), now: measuredTime(String(form.get("reportedAt") ?? ""), now) };
    return withRetry(() => audited({ id: null, name: fmt(m.viaQrBy, { name }), email: null }, (db) => createCase(db, input)));
  });
  if (!done) return json({ error: m.errTooMany }, 429);
  // Mobilen får veta om rapporten ska anmälas vidare, men inte ärendets nummer: sidan har ingen inloggning.
  return json({ saved: true, must: done.must }, 200);
}
