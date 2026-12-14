import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { MESSAGES } from "@/core/i18n";
import { placeLinks } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { themeStyle } from "@/core/theme";
import { MODULES } from "@/modules/registry";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Sidan bakom en plats QR-kod (docs/platser.md), utan inloggning. Finns det en sak att göra på platsen
 * går man direkt dit. Finns det flera får man välja. Adressen är densamma oavsett vilka moduler som är
 * på, så att en uppsatt skylt aldrig behöver bytas.
 */
export default async function PlacePage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place) notFound();
  const links = placeLinks(MODULES, place.company, place.code, place.lang);
  if (links.length === 1) redirect(links[0]!.href);
  const m = MESSAGES[place.lang];
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-5 py-8">
        <Logo name={m.app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{place.name}</h1>
        </div>
        {links.length === 0 ? (
          <p className="text-muted">{m.place.nothing}</p>
        ) : (
          <nav aria-label={m.place.title} className="flex flex-col gap-3">
            <p className="font-semibold">{m.place.title}</p>
            {links.map((l) => (
              <a key={l.key} href={l.href} className="btn-primary">{l.label}</a>
            ))}
          </nav>
        )}
      </main>
    </div>
  );
}
