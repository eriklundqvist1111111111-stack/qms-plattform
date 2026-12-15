import { audited } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { handledFor } from "@/modules/logs/content";
import { logsContent } from "@/modules/logs/content-for";
import { messages } from "@/modules/logs/messages";
import { clientIdOf, measuredTime, readReadings } from "@/modules/logs/rules";
import { loadPoints, tooManyQrReadings } from "@/modules/logs/store";
import { addReadings } from "@/modules/logs/write";
import { MODULES } from "@/modules/registry";

const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Mätvärden via platsens QR-kod, utan inloggning (docs/loggar.md). Enheten kommer från platsens kod, och
 * mätpunkterna måste höra till platsen. Gränserna och valen för vad som gjordes hämtas här, aldrig från
 * mobilen. Mobilen skickar hit direkt, eller i efterhand ur sin kö när nätet har varit borta: då följer
 * tiden då värdena mättes med, och samma omgång sparas bara en gång.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: messages.sv.errSave }, 400);
  }
  const place = await placeByCode(String(form.get("code") ?? ""));
  if (!place || !isModuleOn(MODULES, place.company, "logs")) return json({ error: messages.sv.errGone }, 404);
  const m = messages[place.lang];
  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return json({ saved: 1, out: 0 }, 200);
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (name.length < 2) return json({ error: m.errByName }, 400);
  const content = logsContent(place.company.pack);
  const now = new Date();
  const points = await withUnit(place.unitId, () => loadPoints(now, { placeId: place.id, active: true }));
  const input = readReadings(points.map((p) => ({ id: p.id, min: p.min, max: p.max, handled: handledFor(content, p.kind).map((t) => t[place.lang]) })), form);
  if ("error" in input) return json({ error: m[input.error] }, 400);
  const actor = { id: null, name: fmt(m.viaQrBy, { name }), email: null };
  const opts = { placeId: place.id, now: measuredTime(String(form.get("measuredAt") ?? ""), now), clientId: clientIdOf(form.get("clientId")) };
  const done = await withUnit(place.unitId, async () => {
    if (await tooManyQrReadings()) return null;
    return withRetry(() => audited(actor, (db) => addReadings(db, { id: null, name, lang: place.lang }, input.readings, "qr", opts)));
  });
  if (!done) return json({ error: m.errTooMany }, 429);
  if (done.saved === 0) return json({ error: m.errGone }, 404);
  return json(done, 200);
}
