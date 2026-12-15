import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { excursionsContent } from "@/modules/excursions/content-for";
import { messages } from "@/modules/excursions/messages";
import { QrExcursion } from "@/modules/excursions/qr-excursion";
import { departView } from "@/modules/excursions/store";
import { MODULES } from "@/modules/registry";
import { privacyFor } from "@/packs/privacy-for";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Utflykten via en plats QR-kod (docs/utflykter.md), utan inloggning: kontrollen före avfärd, och räkningen
 * av barnen vid hemkomst i samma mobil. Sidan visar utflyktsmålen och kontrollens punkter, men aldrig vilka
 * utflykter som pågår eller har varit.
 */
export default async function PlaceExcursionPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "excursions")) notFound();
  const m = messages[place.lang];
  const view = await withUnit(place.unitId, () => departView(excursionsContent(place.company.pack), place.lang));
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{m.qrTitle}</h1>
          <p className="text-muted">{m.qrLead}</p>
        </div>
        <QrExcursion m={m} lang={place.lang} code={place.code} sites={view.sites} checks={view.checks} privacy={privacyFor(place.company.pack, place.lang)} />
      </main>
    </div>
  );
}
