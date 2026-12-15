import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { baseUrl } from "@/core/base-url";
import { todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { allergenText } from "@/modules/allergens/list";
import { messages } from "@/modules/allergens/messages";
import { byHeading } from "@/modules/allergens/rules";
import { loadAllergens } from "@/modules/allergens/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

/**
 * Listan till gästerna: rätterna med allergenerna i ord, och QR-koden till samma lista i mobilen. Skrivs ut
 * och sätts upp vid kassan eller på borden.
 */
export default async function AllergenPrintPage() {
  const user = await requireModule("allergens");
  const { lang } = await getT();
  const m = messages[lang];
  // Gästernas kod läggs upp när den första rätten läggs in: finns det rätter finns koden.
  const { dishes, code } = await withUnit(user.unitId, () => loadAllergens());
  const url = code ? `${await baseUrl()}/a/${code}` : null;
  const svg = url ? await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.printOpen} summary={m.guestsHelp}>
          <Link href="/allergens" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.printTitle} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
            <p className="text-sm font-semibold text-muted">{user.companyName}</p>
            <h2 className="h2">{m.printTitle}</h2>
            <p className="text-lg font-semibold">{m.printAsk}</p>
            <p className="text-sm text-muted">{fmt(m.printDay, { day: todayIso() })}</p>
          </div>
          {url && svg && (
            <div className="flex flex-col items-center gap-1 text-center">
              <p className="text-sm font-semibold">{m.printQr}</p>
              {/* QR-koden är en SVG som paketet har ritat av adressen: inget i den kommer från en användare. */}
              <div role="img" aria-label={url} className="w-32 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
            </div>
          )}
        </header>
        {byHeading(dishes).map((g) => (
          <section key={g.heading} className="flex flex-col gap-1">
            {g.heading && <h3 className="font-semibold">{g.heading}</h3>}
            <ul className="flex flex-col divide-y divide-line">
              {g.dishes.map((d) => (
                <li key={d.id} className="flex break-inside-avoid flex-col gap-0.5 py-2.5">
                  <b className="font-semibold">{d.name}</b>
                  <span>{allergenText(d.allergens, lang, m)}</span>
                  {d.guestNote && <span className="text-sm text-muted">{d.guestNote}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {url && <p className="id no-print text-xs break-all text-muted">{m.guestAddress}: {url}</p>}
      </article>
    </>
  );
}
