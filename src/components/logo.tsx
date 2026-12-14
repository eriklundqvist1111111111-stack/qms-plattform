/** Märket: en rund platta med toningen och appens första bokstav, och appens namn. */
export function Logo({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span aria-hidden="true" className="bg-fade grid size-12 shrink-0 place-items-center rounded-full text-xl font-bold text-on-brand">{name.charAt(0)}</span>
      <span className="text-lg leading-[22px] font-bold text-ink">{name}</span>
    </span>
  );
}
