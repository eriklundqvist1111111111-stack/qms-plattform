import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { fmt, MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { messages } from "@/modules/checks/messages";
import { intervalLabel } from "@/modules/checks/rules";
import { qrChecklists } from "@/modules/checks/store";
import { MODULES } from "@/modules/registry";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Kontrollerna som går att göra via en plats QR-kod (docs/kontroller.md), utan inloggning. Finns det en
 * enda går man direkt till den.
 */
export default async function PlaceChecksPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "checks")) notFound();
  const m = messages[place.lang];
  const lists = await withUnit(place.unitId, () => qrChecklists(place.id));
  if (lists.length === 1) redirect(`/k/${place.code}/${lists[0]!.id}`);
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{fmt(m.qrTitle, { place: place.name })}</h1>
          <p className="text-muted">{lists.length ? m.qrLead : m.qrNone}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {lists.map((c) => (
            <li key={c.id}>
              <a href={`/k/${place.code}/${c.id}`} className="card flex min-h-14 flex-col gap-0.5 p-4 hover:bg-surface-2">
                <b className="font-semibold">{c.name}</b>
                <small className="text-sm text-muted">{intervalLabel(c.interval, m)} · {fmt(m.itemsCount, { n: c.items.length })}</small>
              </a>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
