import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/reports/messages";
import { NewReportForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newReport };
}

/** Rapportera i appen, som inloggad. Med ?kind=complaint läggs en kundreklamation in. */
export default async function NewReportPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const user = await requireModule("reports", { write: true });
  const m = messages[user.lang];
  const complaint = (await searchParams).kind === "complaint";
  const places = await withUnit(user.unitId, () => prisma.place.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={complaint ? m.complaintTitle : m.newReport}>
        <Link href="/reports" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <NewReportForm m={m} places={places} complaint={complaint} />
      </section>
    </>
  );
}
