import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { AddPlaceForm, PlaceControls } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.settings.placesTitle };
}

/** Platserna och deras QR-koder (docs/platser.md). Bara den ansvariga. */
export default async function PlacesPage() {
  const user = await requireUser({ admin: true });
  const { m } = await getT();
  const s = m.settings;
  const places = await withUnit(user.unitId, () => prisma.place.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] }));
  return (
    <>
      <Hero eyebrow={s.title} title={s.placesTitle} summary={s.placesLead}>
        <Link href="/settings" className="btn-on-fade">{s.title}</Link>
      </Hero>
      <section aria-labelledby="places" className="card flex flex-col gap-4 p-6">
        <h2 id="places" className="h2">{s.places}</h2>
        {places.length === 0 ? (
          <p className="text-muted">{s.placeEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {places.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                <span className="min-w-0 flex-1 basis-40 font-semibold break-words">{p.name}</span>
                {!p.active && <Chip tone="neutral">{s.placeOffChip}</Chip>}
                {p.active && <Link href={`/settings/places/${p.id}/sign`} className="btn-secondary">{s.placeSign}</Link>}
                <PlaceControls s={s} id={p.id} name={p.name} active={p.active} />
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-muted">{s.placeOffHelp}</p>
        <div className="border-t border-line pt-4">
          <AddPlaceForm s={s} />
        </div>
      </section>
    </>
  );
}
