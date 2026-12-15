import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { fmt, MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { deliveriesContent } from "@/modules/deliveries/content-for";
import { DeliveryForm } from "@/modules/deliveries/delivery-form";
import { formChecks, formReadings } from "@/modules/deliveries/form-content";
import { messages } from "@/modules/deliveries/messages";
import { suggestions, takesDeliveries } from "@/modules/deliveries/store";
import { subjectsFor } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Ta emot en leverans via en plats QR-kod (docs/leveranser.md), utan inloggning. Sidan föreslår
 * leverantörernas namn, men visar inga tidigare leveranser och inga namn på personer. Leveransen skickas
 * till /api/delivery, och saknas täckning sparas den i mobilen och skickas när nätet är tillbaka.
 */
export default async function PlaceDeliveryPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "deliveries")) notFound();
  const m = messages[place.lang];
  const content = deliveriesContent(place.company.pack);
  const names = await withUnit(place.unitId, async () => {
    if (!(await takesDeliveries(place.id))) return null;
    const register = (await subjectsFor(place.company, "deliveries", place.lang)).find((g) => g.kind === "suppliers");
    return suggestions(register?.items.map((i) => i.name) ?? []);
  });
  if (!names) notFound();
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{fmt(m.qrTitle, { place: place.name })}</h1>
          <p className="text-muted">{m.newLead}</p>
        </div>
        <DeliveryForm m={m} readings={formReadings(content, m, place.lang)} checks={formChecks(content, place.lang)} suggestions={names} qr={{ code: place.code }} />
      </main>
    </div>
  );
}
