/** Ordmärket: en lime ruta med en linje, och appens namn. */
export function Logo({ name, onNight = false }: { name: string; onNight?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-lime">
        <span className="h-[3px] w-4 rounded-full bg-ink" />
      </span>
      <span className={`font-display text-[19px] leading-6 font-semibold tracking-[-0.01em] ${onNight ? "text-night-ink" : "text-ink"}`}>{name}</span>
    </span>
  );
}
