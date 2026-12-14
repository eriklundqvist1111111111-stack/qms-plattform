import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages, SUGGESTIONS } from "@/modules/year/messages";
import { NewActivityForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newActivity };
}

/** Ny återkommande aktivitet. */
export default async function NewActivityPage() {
  const user = await requireModule("year", { write: true });
  const m = messages[user.lang];
  const people = await withUnit(user.unitId, () => prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.newActivity}>
        <Link href="/year" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <NewActivityForm m={m} people={people} suggestions={SUGGESTIONS[user.lang]} today={todayIso()} />
      </section>
    </>
  );
}
