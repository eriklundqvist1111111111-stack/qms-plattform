import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { competenceContent } from "@/modules/competence/content-for";
import { IntroForm } from "@/modules/competence/intro-form";
import { introLabels } from "@/modules/competence/intro-qr";
import { messages } from "@/modules/competence/messages";
import { introQrOn } from "@/modules/competence/store";
import { MODULES } from "@/modules/registry";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Introduktionen via en plats QR-kod (docs/kompetens.md), utan inloggning: den som är ny eller vikarie går
 * igenom punkterna och skriver sitt namn. Sidan finns bara när modulen är på och den ansvariga har slagit på
 * introduktionen via QR-kod. Den visar ingenting om vilka som har gått igenom listan.
 */
export default async function PlaceIntroPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "competence")) notFound();
  if (!(await withUnit(place.unitId, () => introQrOn()))) notFound();
  const m = messages[place.lang];
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{m.qrPageTitle}</h1>
          <p className="text-muted">{m.qrPageLead}</p>
        </div>
        <IntroForm m={m} code={place.code} points={introLabels(competenceContent(place.company.pack).intro, place.lang)} />
      </main>
    </div>
  );
}
