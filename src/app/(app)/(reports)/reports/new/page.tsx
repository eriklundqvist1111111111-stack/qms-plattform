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

/** Rapportera i appen, som inloggad. */
export default async function NewReportPage() {
  const user = await requireModule("reports", { write: true });
  const m = messages[user.lang];
  const places = await withUnit(user.unitId, () => prisma.place.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.newReport}>
        <Link href="/reports" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <NewReportForm m={m} places={places} />
      </section>
    </>
  );
}
