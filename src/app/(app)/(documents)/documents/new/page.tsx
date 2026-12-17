import { isAdmin } from "@/core/roles";
import { isExtended } from "@/core/levels";
import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/documents/messages";
import { requireModule } from "@/modules/guard";
import { NewDocumentForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newDocument };
}

/** Nytt dokument med sin första version. */
export default async function NewDocumentPage() {
  const user = await requireModule("documents", { write: true });
  const m = messages[user.lang];
  const { areas, types, people } = await withUnit(user.unitId, async () => ({
    areas: await prisma.documentArea.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    types: await prisma.documentType.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.newDocument}>
        <Link href="/documents" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <NewDocumentForm m={m} areas={areas} types={types} people={people} today={todayIso()} draft={isExtended(user, "documents")} canExternal={isExtended(user, "documents") && isAdmin(user.role)} />
      </section>
    </>
  );
}
