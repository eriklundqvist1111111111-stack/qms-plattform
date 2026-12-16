"use client";

/** En av paketets sorter som den visas i formuläret. */
export type SortView = { key: string; label: string; hint: string; photos: boolean };

/** Valet "Något annat": en vanlig avvikelse, utan sort. */
export const OTHER = "other";

/**
 * Valet av sort i en rapport, när paketet har egna sorter (docs/avvikelser.md): stora knappar, en per sort,
 * och "Något annat". Raden under den valda sorten säger vad som gäller, t.ex. att barnets namn inte skrivs.
 */
export function SortPicker({ label, other, sorts, value, onChange }: { label: string; other: string; sorts: SortView[]; value: string; onChange: (key: string) => void }) {
  const pick = "flex min-h-12 cursor-pointer items-center rounded-2xl border px-4 py-2 text-[15px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand";
  const chosen = sorts.find((s) => s.key === value);
  return (
    <div>
      <fieldset className="flex flex-col gap-2">
        <legend className="label">{label}</legend>
        {[...sorts.map((s) => ({ key: s.key, label: s.label })), { key: OTHER, label: other }].map((s) => (
          <label key={s.key} className={`${pick} ${value === s.key ? "border-transparent bg-brand-soft text-brand-deep" : "border-control bg-card text-ink"}`}>
            <input type="radio" name="sortChoice" value={s.key} checked={value === s.key} onChange={() => onChange(s.key)} className="sr-only" />
            {s.label}
          </label>
        ))}
      </fieldset>
      {chosen && <p role="note" className="pt-2 text-sm font-semibold text-info">{chosen.hint}</p>}
    </div>
  );
}
