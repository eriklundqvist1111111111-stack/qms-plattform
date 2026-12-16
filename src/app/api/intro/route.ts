import { audited } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { competenceContent } from "@/modules/competence/content-for";
import { introLabels, introRunSchema } from "@/modules/competence/intro-qr";
import { messages } from "@/modules/competence/messages";
import { firstError } from "@/modules/competence/rules";
import { introQrOn, tooManyIntroRuns } from "@/modules/competence/store";
import { addIntroRun } from "@/modules/competence/write";
import { MODULES } from "@/modules/registry";

const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Introduktionen via platsens QR-kod, utan inloggning (docs/kompetens.md). Enheten och platsen kommer från
 * platsens kod, och punkterna från servern: mobilen skickar bara namnet och vilka punkter som är bockade.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: messages.sv.errSave }, 400);
  }
  const place = await placeByCode(String(form.get("code") ?? ""));
  if (!place || !isModuleOn(MODULES, place.company, "competence")) return json({ error: messages.sv.errQrGone }, 404);
  const m = messages[place.lang];
  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return json({ saved: true }, 200);
  const points = introLabels(competenceContent(place.company.pack).intro, place.lang);
  const parsed = introRunSchema(points.map((p) => p.key)).safeParse({ name: String(form.get("name") ?? ""), checks: form.getAll("checks").filter((v): v is string => typeof v === "string") });
  if (!parsed.success) return json({ error: firstError(parsed.error, m) }, 400);
  const name = parsed.data.name;
  const res = await withUnit(place.unitId, async () => {
    if (!(await introQrOn())) return "gone";
    if (await tooManyIntroRuns()) return "many";
    await audited({ id: null, name: fmt(m.viaQrBy, { name }), email: null }, (db) => addIntroRun(db, { name, points: points.map((p) => p.label), placeName: place.name }));
    return "ok";
  });
  if (res === "gone") return json({ error: m.errQrGone }, 404);
  if (res === "many") return json({ error: m.errQrTooMany }, 429);
  return json({ saved: true }, 200);
}
