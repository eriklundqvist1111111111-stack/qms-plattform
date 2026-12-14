import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { requireUser } from "@/core/auth";
import { baseUrl } from "@/core/base-url";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { placeLinksFor } from "@/modules/hook-registry";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.settings.placeSign };
}

/** Skylten till en plats: QR-koden och vad den är till för. Skrivs ut och sätts upp på platsen. */
export default async function SignPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser({ admin: true });
  const { m, lang } = await getT();
  const s = m.settings;
  const { id } = await params;
  const place = await withUnit(user.unitId, () => prisma.place.findFirst({ where: { id, active: true } }));
  if (!place) notFound();
  const url = `${await baseUrl()}/p/${place.code}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const lines = (await placeLinksFor({ id: place.id, unitId: place.unitId, code: place.code, company: user }, lang)).map((l) => l.sign);
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={s.placesTitle} title={s.placeSign} summary={place.name}>
          <Link href="/settings/places" className="btn-on-fade">{s.backToPlaces}</Link>
          <PrintButton label={s.signPrint} />
        </Hero>
      </div>
      <section aria-label={place.name} className="card mx-auto flex w-full max-w-md flex-col items-center gap-5 p-8 text-center print:border-0 print:shadow-none">
        <p className="text-sm font-semibold text-muted">{user.companyName}</p>
        <h2 className="text-[32px] leading-[38px] font-bold break-words">{place.name}</h2>
        {lines.map((line) => (
          <p key={line} className="text-xl leading-7 font-semibold">{line}</p>
        ))}
        {/* QR-koden är en SVG som paketet har ritat av adressen ovan: inget i den kommer från en användare. */}
        <div role="img" aria-label={url} className="w-64 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-lg font-semibold">{s.signScan}</p>
        <p className="text-muted">{s.signNoLogin}</p>
        <p className="id text-xs break-all text-muted">{url}</p>
      </section>
    </>
  );
}
