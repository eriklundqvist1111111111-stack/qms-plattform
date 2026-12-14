import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import { RunForm } from "@/modules/checks/run-form";
import { requireModule } from "@/modules/guard";
import { issueReceiver } from "@/modules/hook-registry";
import { runChecklist } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].runTitle };
}

/** Gör kontrollen: checklistan i mobilen. */
export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("checks", { write: true });
  const m = messages[user.lang];
  const { id } = await params;
  const checklist = await withUnit(user.unitId, () => prisma.checklist.findFirst({ where: { id, active: true }, select: { id: true, name: true, note: true, items: true } }));
  if (!checklist) notFound();
  return (
    <>
      <Hero eyebrow={m.runTitle} title={checklist.name} summary={checklist.note || m.runLead}>
        <Link href={`/checks/${checklist.id}`} className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="mx-auto w-full max-w-2xl">
        {/* Bilden till en brist följer med till avvikelsen. Utan den modulen blir bristen en åtgärd, utan bild. */}
        <RunForm m={m} items={checklist.items} action={runChecklist.bind(null, checklist.id)} photos={issueReceiver(user) !== null} askName={false} />
      </div>
    </>
  );
}
