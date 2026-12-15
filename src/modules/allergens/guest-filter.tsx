"use client";

import { useState } from "react";
import { fmt } from "@/core/i18n";
import type { AllergenMessages } from "./messages";

type Option = { key: string; name: string };
type Dish = { id: string; name: string; heading: string; allergens: string[]; text: string; guestNote: string };

/**
 * Gästens sida: tryck på det du inte tål, och se vilka rätter som innehåller det. Rätterna står alltid
 * kvar, med sina allergener i ord: valen markerar dem bara. Inget skickas någonstans.
 */
export function GuestFilter({ m, options, groups }: { m: AllergenMessages; options: Option[]; groups: { heading: string; dishes: Dish[] }[] }) {
  const [avoid, setAvoid] = useState<string[]>([]);
  const toggle = (key: string) => setAvoid((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const chosen = options.filter((o) => avoid.includes(o.key)).map((o) => o.name);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div role="group" aria-label={m.guestLead} className="flex flex-wrap gap-2">
          {options.map((o) => (
            <button
              key={o.key} type="button" aria-pressed={avoid.includes(o.key)} onClick={() => toggle(o.key)}
              className={`min-h-12 rounded-full border px-4 text-[15px] font-semibold ${avoid.includes(o.key) ? "border-transparent bg-brand text-on-brand" : "border-control bg-card text-ink"}`}
            >
              {o.name}
            </button>
          ))}
        </div>
        {avoid.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="font-semibold">{fmt(m.guestChosen, { text: chosen.join(", ") })}</p>
            <button type="button" onClick={() => setAvoid([])} className="min-h-12 text-sm font-semibold text-brand-text underline">{m.guestClear}</button>
          </div>
        )}
      </div>
      {groups.map((g) => (
        <section key={g.heading} className="flex flex-col gap-2">
          {g.heading && <h2 className="h2">{g.heading}</h2>}
          <ul className="flex flex-col gap-2">
            {g.dishes.map((d) => {
              const hit = avoid.some((k) => d.allergens.includes(k));
              return (
                <li key={d.id} className={`flex flex-col gap-1 rounded-2xl p-4 ${avoid.length === 0 ? "card" : hit ? "bg-danger-bg" : "bg-ok-bg"}`}>
                  <b className="text-lg font-semibold break-words">{d.name}</b>
                  {avoid.length > 0 && <p className={`font-bold ${hit ? "text-danger" : "text-ok"}`}>{hit ? m.guestAvoid : m.guestFree}</p>}
                  <p className="text-sm">{fmt(m.guestContains, { text: d.text })}</p>
                  {d.guestNote && <p className="text-sm text-muted">{d.guestNote}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
