import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import { requireModule } from "@/modules/guard";
import { NewChecklistForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newChecklist };
}

/** Ny checklista. Bara den ansvariga. */
export default async function NewChecklistPage() {
  const user = await requireModule("checks", { admin: true });
  const m = messages[user.lang];
  const { people, places } = await withUnit(user.unitId, async () => ({
    people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    places: await prisma.place.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.newChecklist}>
        <Link href="/checks" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <NewChecklistForm m={m} people={people} places={places} today={todayIso()} />
      </section>
    </>
  );
}
