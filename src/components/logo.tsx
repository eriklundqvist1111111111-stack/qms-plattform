/** Ordmärket: en ruta i huvudfärgen med en linje, och appens namn. */
export function Logo({ name, onNav = false }: { name: string; onNav?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand">
        <span className="h-[3px] w-4 rounded-full bg-on-brand" />
      </span>
      <span className={`font-display text-[19px] leading-6 font-semibold tracking-[-0.01em] ${onNav ? "text-on-nav" : "text-ink"}`}>{name}</span>
    </span>
  );
}
