import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { themeStyle } from "@/core/theme";
import { MODULES } from "@/modules/registry";
import { reportSorts } from "@/modules/reports/content-for";
import { messages } from "@/modules/reports/messages";
import { privacyFor } from "@/packs/privacy-for";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Rapportera via en plats QR-kod (docs/avvikelser.md). Ingen inloggning. Platsen och enheten kommer från
 * koden i adressen. Är modulen avstängd eller platsen avstängd finns sidan inte.
 */
export default async function ReportPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "reports")) notFound();
  const m = messages[place.lang];
  // Paketets egna sorter, t.ex. Ett barn har skadat sig. Utan sorter är formuläret som det alltid har varit.
  const sorts = reportSorts(place.company.pack).map((s) => ({ key: s.key, label: s.label[place.lang], hint: s.hint[place.lang], photos: s.photos }));
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName} · {place.name}</p>
          <h1 className="h1">{MODULES.find((mod) => mod.key === "reports")!.place!.label[place.lang]}</h1>
          <p className="text-muted">{m.qrLead}</p>
        </div>
        <ReportForm m={m} code={place.code} privacy={privacyFor(place.company.pack, place.lang)} sorts={sorts} />
      </main>
    </div>
  );
}
