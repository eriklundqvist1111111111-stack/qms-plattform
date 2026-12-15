import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { addMonths, todayIso } from "@/core/dates";
import { getT } from "@/core/i18n/server";
import { messages } from "@/modules/compliance/messages";
import { BACK_MONTHS } from "@/modules/compliance/review";
import { requireModule } from "@/modules/guard";
import { ReviewForm } from "../../parts";
import { agendaFor } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].reviewStart };
}

/** En ny genomgång: dagordningen med siffrorna från appen, en anteckning och besluten under varje punkt. Bara den ansvariga. */
export default async function NewReviewPage() {
  const user = await requireModule("compliance", { admin: true });
  const { lang } = await getT();
  const m = messages[lang];
  const today = todayIso();
  const { agenda } = await agendaFor(user, lang);
  return (
    <>
      <Hero eyebrow={m.review} title={m.reviewStart} summary={m.newLead}>
        <Link href="/compliance/review" className="btn-on-fade">{m.backReview}</Link>
      </Hero>
      <ReviewForm m={m} today={today} earliest={addMonths(today, -BACK_MONTHS)} points={agenda.map(({ point, figures }) => ({ title: point.title[lang], help: point.help[lang], figures }))} />
    </>
  );
}
