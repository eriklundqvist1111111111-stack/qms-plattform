import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { toIso } from "@/core/dates";
import { fmt, MESSAGES } from "@/core/i18n";
import { isModuleOn } from "@/core/modules";
import { placeByCode } from "@/core/place-store";
import { withUnit } from "@/core/scope";
import { themeStyle } from "@/core/theme";
import { warnDaysFor } from "@/core/unit-store";
import { messages } from "@/modules/equipment/messages";
import { loadEquipment } from "@/modules/equipment/store";
import { MODULES } from "@/modules/registry";
import { statusLine } from "@/modules/equipment/status";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Utrustningen på en plats, via platsens QR-kod (docs/utrustning.md), utan inloggning: får den användas,
 * eller är den spärrad? Sidan visar bara läget. Inget går att ändra här, och inga namn på personer visas.
 */
export default async function PlaceEquipmentPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await placeByCode((await params).code);
  if (!place || !isModuleOn(MODULES, place.company, "equipment")) notFound();
  const m = messages[place.lang];
  const now = new Date();
  const items = (await withUnit(place.unitId, async () => loadEquipment(await warnDaysFor(place.unitId), undefined, { placeId: place.id, active: true }))).active;
  return (
    <div style={themeStyle(place.theme)} lang={place.lang} className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-5 py-6">
        <Logo name={MESSAGES[place.lang].app.short} />
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">{place.companyName}</p>
          <h1 className="h1">{fmt(m.qrTitle, { place: place.name })}</h1>
          <p className="text-muted">{items.length ? m.qrLead : m.qrNone}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {items.map((e) => {
            const blocked = e.blocking.length > 0;
            return (
              <li key={e.id} className={`flex flex-col gap-2 rounded-2xl p-4 ${blocked ? "bg-danger-bg" : "card"}`}>
                <b className="text-lg font-semibold">{e.label}</b>
                <p className={`text-lg font-bold ${blocked ? "text-danger" : "text-ok"}`}>{blocked ? m.blockedLong : m.mayUse}</p>
                <ul className="flex flex-col gap-0.5 text-sm">
                  {(blocked ? e.blocking : e.checks).map((c) => (
                    <li key={c.id}>{fmt(m.rowLine, { check: c.name, text: statusLine(c.state, c.latest ? toIso(c.latest.doneAt) : null, m, now, place.lang) })}</li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
