import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/changes/messages";
import { loadPeople } from "@/modules/changes/store";
import { requireModule } from "@/modules/guard";
import { ProposalForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newChange };
}

/** Ett nytt förslag till ändring. */
export default async function NewChangePage() {
  const user = await requireModule("changes", { write: true });
  const m = messages[user.lang];
  const people = await withUnit(user.unitId, () => loadPeople());
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.newChange} summary={m.summaryEmpty}>
        <Link href="/changes" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <ProposalForm m={m} people={people} />
      </section>
    </>
  );
}
