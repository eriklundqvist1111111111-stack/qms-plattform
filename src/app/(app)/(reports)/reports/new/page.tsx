import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { subjectsFor } from "@/modules/hook-registry";
import { reportSorts } from "@/modules/reports/content-for";
import { messages } from "@/modules/reports/messages";
import { privacyFor } from "@/packs/privacy-for";
import { NewReportForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newReport };
}

/**
 * Rapportera i appen, som inloggad. Med ?kind=complaint läggs en kundreklamation in, och med
 * ?subject=<modul>:<id> är det ärendet gäller redan valt (t.ex. från en leverantörs sida).
 */
export default async function NewReportPage({ searchParams }: { searchParams: Promise<{ kind?: string; subject?: string }> }) {
  const user = await requireModule("reports", { write: true });
  const m = messages[user.lang];
  const { kind, subject = "" } = await searchParams;
  const complaint = kind === "complaint";
  const { places, subjects } = await withUnit(user.unitId, async () => ({
    places: await prisma.place.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    // Det ärendet kan gälla i andra påslagna moduler. Finns inget visas inget fält.
    subjects: (await subjectsFor(user, "reports", user.lang)).filter((g) => g.items.length > 0),
  }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={complaint ? m.complaintTitle : m.newReport}>
        <Link href="/reports" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <NewReportForm m={m} places={places} complaint={complaint} subjects={subjects} subject={subject} privacy={privacyFor(user.pack, user.lang)} reporter={user.name} sorts={complaint ? [] : reportSorts(user.pack).map((s) => ({ key: s.key, label: s.label[user.lang], hint: s.hint[user.lang], photos: s.photos }))} />
      </section>
    </>
  );
}
