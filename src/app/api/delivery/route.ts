import { audited } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { clientIdOf, measuredTime } from "@/core/offline-input";
import { placeByCode } from "@/core/place-store";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { deliveriesContent } from "@/modules/deliveries/content-for";
import { messages } from "@/modules/deliveries/messages";
import { matchSubject, readDelivery } from "@/modules/deliveries/rules";
import { takesDeliveries, tooManyQrDeliveries } from "@/modules/deliveries/store";
import { addDelivery } from "@/modules/deliveries/write";
import { issueReceiver, subjectsFor } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";

const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * En leverans via platsens QR-kod, utan inloggning (docs/leveranser.md). Enheten kommer från platsens kod.
 * Vad som mäts och frågas, gränserna och leverantören i registret hämtas här, aldrig från mobilen. Mobilen
 * skickar hit direkt, eller i efterhand ur sin kö när nätet har varit borta: då följer tiden då leveransen
 * togs emot med, och samma leverans sparas bara en gång.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: messages.sv.errSave }, 400);
  }
  const place = await placeByCode(String(form.get("code") ?? ""));
  if (!place || !isModuleOn(MODULES, place.company, "deliveries")) return json({ error: messages.sv.errGone }, 404);
  const m = messages[place.lang];
  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return json({ saved: true, ok: true }, 200);
  const read = readDelivery(deliveriesContent(place.company.pack), form, place.lang);
  if ("error" in read) return json({ error: m[read.error] }, 400);
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (name.length < 2) return json({ error: m.errByName }, 400);
  const now = new Date();
  const done = await withUnit(place.unitId, async () => {
    if (!(await takesDeliveries(place.id))) return "gone" as const;
    if (await tooManyQrDeliveries(now)) return "many" as const;
    const register = (await subjectsFor(place.company, "deliveries", place.lang)).find((g) => g.kind === "suppliers");
    const match = register ? matchSubject(read.input.supplier, register.items) : null;
    const opts = {
      by: { id: null, name }, lang: place.lang, source: "qr" as const, place: { id: place.id, name: place.name },
      subject: match ? { kind: "suppliers", id: match.id, name: match.name } : null, receive: issueReceiver(place.company),
      now: measuredTime(String(form.get("receivedAt") ?? ""), now), clientId: clientIdOf(form.get("clientId")),
    };
    // Namnet skrivs som det står i registret, så att samma leverantör inte står på flera sätt.
    const input = match ? { ...read.input, supplier: match.name } : read.input;
    return withRetry(() => audited({ id: null, name: fmt(m.viaQrBy, { name }), email: null }, (db) => addDelivery(db, input, opts)));
  });
  if (done === "gone") return json({ error: m.errGone }, 404);
  if (done === "many") return json({ error: m.errTooMany }, 429);
  // Mobilen får veta om det blev en anmärkning, men inte vad den blev: sidan har ingen inloggning.
  return json({ saved: true, ok: done.ok }, 200);
}
