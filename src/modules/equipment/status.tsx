/** Läget för något som görs regelbundet, som platta och som mening. Används av modulens sidor och av QR-sidan. */
import { Chip, type Tone } from "@/components/app/chip";
import { fromIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import type { EquipmentMessages } from "./messages";
import type { CheckKind, CheckState } from "./rules";

const TONE: Record<CheckKind, Tone> = { valid: "ok", soon: "brand", expired: "danger", failed: "danger", missing: "warn" };

/** Läget för något som görs regelbundet, som ett ord. */
export function statusWord(kind: CheckKind, m: EquipmentMessages): string {
  return kind === "valid" ? m.stValid : kind === "soon" ? m.stSoon : kind === "expired" ? m.stExpired : kind === "failed" ? m.stFailed : m.stMissing;
}

export function StatusChip({ kind, m }: { kind: CheckKind; m: EquipmentMessages }) {
  return <Chip tone={TONE[kind]}>{statusWord(kind, m)}</Chip>;
}

/** Läget i en mening: när nästa gång är, eller varför det inte är i ordning. `failedAt` är dagen för ett underkännande. */
export function statusLine(state: CheckState, failedAt: string | null, m: EquipmentMessages, now: Date, lang: Lang): string {
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  if (state.kind === "missing") return m.lineMissing;
  if (state.kind === "failed") return fmt(m.lineFailed, { day: failedAt ? day(failedAt) : "" });
  if (!state.next) return "";
  return fmt(state.kind === "expired" ? m.lineExpired : m.lineNext, { day: day(state.next) });
}
