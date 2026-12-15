import { audited } from "@/core/audit";
import { formObject } from "@/core/form";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { hashToken } from "@/core/tokens";
import { excursionsContent } from "@/modules/excursions/content-for";
import { messages } from "@/modules/excursions/messages";
import { firstError, PHONE_KEY, returnSchema } from "@/modules/excursions/rules";
import { readDeparture, tooManyQrStarts } from "@/modules/excursions/store";
import { returnExcursion, startExcursion } from "@/modules/excursions/write";
import { MODULES } from "@/modules/registry";

const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * En utflykt via platsens QR-kod, utan inloggning (docs/utflykter.md): avfärden (`op=start`) och hemkomsten
 * (`op=return`). Enheten kommer från platsens kod, aldrig från mobilen. Mobilen skapar själv en nyckel när
 * utflykten startas, och bara en hash av den sparas: samma mobil kan sedan räkna in barnen. Sidan lämnar
 * aldrig ut vilka utflykter som pågår.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: messages.sv.errSave }, 400);
  }
  const place = await placeByCode(String(form.get("code") ?? ""));
  if (!place || !isModuleOn(MODULES, place.company, "excursions")) return json({ error: messages.sv.errGone }, 404);
  const m = messages[place.lang];
  const key = String(form.get("key") ?? "");
  if (!PHONE_KEY.test(key)) return json({ error: m.errSave }, 400);
  const phoneKeyHash = hashToken(key);
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  const actor = { id: null, name: fmt(m.viaQrBy, { name: name || m.someone }), email: null };

  if (form.get("op") === "return") {
    const parsed = returnSchema.safeParse(formObject(form));
    if (!parsed.success) return json({ error: firstError(parsed.error, m) }, 400);
    const res = await withUnit(place.unitId, () => withRetry(() => audited(actor, (db) => returnExcursion(db, { phoneKeyHash }, { ...parsed.data, byName: name }))));
    if (res.kind === "gone") return json({ error: m.errNotFound, gone: true }, 409);
    if (res.kind === "count") return json({ error: fmt(m.errCountNote, { children: res.children, returned: parsed.data.returned }) }, 400);
    return json({ saved: true }, 200);
  }

  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return json({ saved: true, startedAt: new Date().toISOString(), site: "", children: 0, adults: 0 }, 200);
  if (name.length < 2) return json({ error: m.errLeader }, 400);
  const now = new Date();
  const res = await withUnit(place.unitId, async () => {
    const read = await readDeparture(form, excursionsContent(place.company.pack), place.lang, m);
    if ("error" in read) return read;
    if (await tooManyQrStarts(now)) return { error: m.errTooMany, many: true };
    const d = read.data;
    const made = await withRetry(() => audited(actor, (db) => startExcursion(db, { ...d, by: { id: null, name }, source: "qr", phoneKeyHash, now })));
    return { saved: true, startedAt: made.startedAt.toISOString(), site: d.siteName, children: d.children, adults: d.adults };
  });
  if ("error" in res) return json({ error: res.error }, "many" in res ? 429 : 400);
  return json(res, 200);
}
