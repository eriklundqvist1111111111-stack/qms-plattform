import { after } from "next/server";
import { audited } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { MODULES } from "@/modules/registry";
import { reportSorts } from "@/modules/reports/content-for";
import { messages } from "@/modules/reports/messages";
import { notifyNewReport } from "@/modules/reports/notify";
import { createReport, readPhotos, withRetry } from "@/modules/reports/report-write";
import { firstError, reportSchema } from "@/modules/reports/rules";
import { tooManyQrReports } from "@/modules/reports/store";

const json = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * En rapport via QR-kod, utan inloggning (docs/avvikelser.md). Enheten kommer från platsens kod, aldrig
 * från det mobilen skickar. Svarar med ärendets nummer.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: messages.sv.errSend }, 400);
  }
  const place = await placeByCode(String(form.get("code") ?? ""));
  if (!place || !isModuleOn(MODULES, place.company, "reports")) return json({ error: messages.sv.errGone }, 404);
  const m = messages[place.lang];
  const parsed = reportSchema.safeParse({ text: form.get("text"), reporterName: form.get("reporterName") ?? "", clientId: form.get("clientId") ?? undefined, sort: form.get("sort") ?? "" });
  if (!parsed.success) return json({ error: firstError(parsed.error, m) }, 400);
  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return json({ number: 0 }, 200);
  const { text, reporterName, clientId } = parsed.data;
  // Sorten måste finnas i företagets paket. En sort utan bilder (ett barns olycka) tar inte emot några.
  const sort = parsed.data.sort ? reportSorts(place.company.pack).find((s) => s.key === parsed.data.sort) : undefined;
  if (parsed.data.sort && !sort) return json({ error: m.errSort }, 400);
  const photos = sort && !sort.photos ? [] : await readPhotos(form.getAll("photo"));
  if (typeof photos === "string") return json({ error: m[photos] }, 400);
  const result = await withUnit(place.unitId, async () => {
    if (await tooManyQrReports()) return null;
    const actor = { id: null, name: reporterName ? fmt(m.qrActorNamed, { name: reporterName }) : m.qrActor, email: null };
    return withRetry(() => audited(actor, (db) => createReport(db, { text, reporterName, clientId, kind: sort?.key, source: "qr", place: { id: place.id, name: place.name }, photos })));
  });
  if (!result) return json({ error: m.errBusy }, 429);
  // Mejlet skickas efter svaret, så att den som rapporterar inte får vänta. Går det inte att skicka påverkar det inte rapporten.
  after(() => notifyNewReport({ id: place.unitId, companyName: place.companyName, isDemo: place.company.isDemo }, { id: result.id, number: result.number, placeName: place.name }, place.lang).catch((e) => console.error("notifyNewReport", e)));
  return json({ number: result.number }, 200);
}
