import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { themeStyle } from "@/core/theme";
import { messages } from "@/modules/abuse/messages";
import { CaseReportForm } from "@/modules/abuse/report-form";
import { MODULES } from "@/modules/registry";
import { privacyFor } from "@/packs/privacy-for";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Rapportera via en plats QR-kod när ett barn kan ha blivit kränkt (docs/krankande-behandling.md), utan
 * inloggning. Sidan visar inga ärenden. Rapporten skickas till /api/abuse, och saknas täckning sparas den i
 * mobilen och skickas när nätet är tillbaka.
 */
export default async function PlaceAbusePage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "abuse")) notFound();
  const m = messages[place.lang];
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName} · {place.name}</p>
          <h1 className="h1">{m.qrTitle}</h1>
          <p className="text-muted">{m.reportLead}</p>
        </div>
        <CaseReportForm m={m} privacy={privacyFor(place.company.pack, place.lang)} qr={{ code: place.code }} />
      </main>
    </div>
  );
}
