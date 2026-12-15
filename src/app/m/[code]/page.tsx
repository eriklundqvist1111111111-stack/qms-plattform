import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { fmt, MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { logsContent } from "@/modules/logs/content-for";
import { formPoints } from "@/modules/logs/form-points";
import { LogForm } from "@/modules/logs/log-form";
import { messages } from "@/modules/logs/messages";
import { loadPoints } from "@/modules/logs/store";
import { MODULES } from "@/modules/registry";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Logga mätvärden via en plats QR-kod (docs/loggar.md), utan inloggning: alla mätpunkter på platsen i ett
 * formulär. Sidan visar gränsen och det senaste värdet, men inga namn på personer. Värdena skickas till
 * /api/log, och saknas täckning sparas de i mobilen och skickas när nätet är tillbaka.
 */
export default async function PlaceLogPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "logs")) notFound();
  const m = messages[place.lang];
  const points = await withUnit(place.unitId, () => loadPoints(new Date(), { placeId: place.id, active: true }));
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{fmt(m.qrTitle, { place: place.name })}</h1>
          <p className="text-muted">{points.length ? m.logLead : m.qrNone}</p>
        </div>
        {points.length > 0 && <LogForm m={m} points={formPoints(points, logsContent(place.company.pack), m, place.lang)} qr={{ code: place.code }} />}
      </main>
    </div>
  );
}
