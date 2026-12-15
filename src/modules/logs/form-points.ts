/** Mätpunkterna som formuläret behöver dem: gränsen i ord, det senaste värdet och valen för vad som gjordes. */
import { formatStamp } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { handledFor, type LogsContent } from "./content";
import type { LogFormPoint } from "./log-form";
import type { LogsMessages } from "./messages";
import { limitText, valueText } from "./rules";
import type { LoadedPoint } from "./store";

export function latestLine(p: LoadedPoint, m: LogsMessages, lang: Lang): string {
  return p.latest ? fmt(m.latest, { value: valueText(p.latest.value, p.measure, lang), when: formatStamp(p.latest.measuredAt) }) : m.never;
}

export function formPoints(points: LoadedPoint[], content: LogsContent, m: LogsMessages, lang: Lang): LogFormPoint[] {
  return points.map((p) => ({
    id: p.id, name: p.name, measure: p.measure, min: p.min, max: p.max,
    limit: limitText(p, p.measure, m, lang), latest: p.latest ? latestLine(p, m, lang) : null,
    handled: handledFor(content, p.kind).map((t) => t[lang]),
  }));
}
