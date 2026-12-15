"use server";

import { audited } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { handledFor } from "@/modules/logs/content";
import { logsContent } from "@/modules/logs/content-for";
import type { LogState } from "@/modules/logs/log-form";
import { messages } from "@/modules/logs/messages";
import { readReadings } from "@/modules/logs/rules";
import { loadPoints, tooManyQrReadings } from "@/modules/logs/store";
import { addReadings } from "@/modules/logs/write";
import { MODULES } from "@/modules/registry";

/**
 * Mätvärden via platsens QR-kod, utan inloggning (docs/loggar.md). Enheten kommer från platsens kod, och
 * mätpunkterna måste höra till platsen. Gränserna och valen för vad som gjordes hämtas här, aldrig från mobilen.
 */
export async function logByQr(code: string, _prev: LogState, form: FormData): Promise<LogState> {
  const place = await placeByCode(code);
  if (!place || !isModuleOn(MODULES, place.company, "logs")) return { error: messages.sv.errGone };
  const m = messages[place.lang];
  // Fältet "website" syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas.
  if (String(form.get("website") ?? "") !== "") return { done: { saved: 1, out: 0 } };
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (name.length < 2) return { error: m.errByName };
  const content = logsContent(place.company.pack);
  const points = await withUnit(place.unitId, () => loadPoints(new Date(), { placeId: place.id, active: true }));
  const input = readReadings(points.map((p) => ({ id: p.id, min: p.min, max: p.max, handled: handledFor(content, p.kind).map((t) => t[place.lang]) })), form);
  if ("error" in input) return { error: m[input.error] };
  const actor = { id: null, name: fmt(m.viaQrBy, { name }), email: null };
  const done = await withUnit(place.unitId, async () => {
    if (await tooManyQrReadings()) return null;
    return withRetry(() => audited(actor, (db) => addReadings(db, { id: null, name, lang: place.lang }, input.readings, "qr", { placeId: place.id })));
  });
  if (!done) return { error: m.errTooMany };
  if (done.saved === 0) return { error: m.errGone };
  return { done };
}
