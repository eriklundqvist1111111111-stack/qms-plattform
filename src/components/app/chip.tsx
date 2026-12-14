export type Tone = "ok" | "warn" | "danger" | "neutral" | "info" | "brand";

const TONE: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-surface-2 text-muted",
  info: "bg-info-bg text-info",
  // Kundens färg: det som är på gång, inte ett läge som ska larma.
  brand: "bg-brand-soft text-brand-deep",
};

/** Läget som ett ord i en liten platta. Färgen bär aldrig betydelsen ensam. */
export function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`inline-block shrink-0 rounded-full px-2.5 py-[3px] text-xs leading-[18px] font-semibold whitespace-nowrap ${TONE[tone]}`}>{children}</span>;
}
