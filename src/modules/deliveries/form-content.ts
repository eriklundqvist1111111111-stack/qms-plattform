/** Det som mäts vid en leverans, som formuläret behöver det: gränsen i ord och hjälptexten. */
import type { Lang } from "@/core/i18n";
import type { DeliveriesContent } from "./content";
import type { FormReading } from "./delivery-form";
import type { DeliveriesMessages } from "./messages";
import { limitText } from "./rules";

export function formReadings(content: DeliveriesContent, m: DeliveriesMessages, lang: Lang): FormReading[] {
  return content.readings.map((r) => {
    const limits = { min: r.min ?? null, max: r.max ?? null };
    return { key: r.key, label: r.label[lang], measure: r.measure, ...limits, limit: limitText(limits, r.measure, m, lang), help: r.help?.[lang] ?? "" };
  });
}

export function formChecks(content: DeliveriesContent, lang: Lang): { key: string; text: string }[] {
  return content.checks.map((c) => ({ key: c.key, text: c.text[lang] }));
}
