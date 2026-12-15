import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";
import { yearNumbers } from "@/modules/workenv/store";
import { ReviewForm } from "../../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].reviewStart };
}

/** Årets uppföljning: punkterna att gå igenom. Bara den ansvariga. */
export default async function NewReviewPage() {
  const user = await requireModule("workenv", { admin: true });
  const { lang } = await getT();
  const m = messages[lang];
  const numbers = await withUnit(user.unitId, () => yearNumbers());
  return (
    <>
      <Hero eyebrow={m.reviewTitle} title={m.reviewStart} summary={m.reviewHelp}>
        <Link href="/workenv/review" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <p className="text-muted">{m.yearInApp}: {fmt(m.yearNumbers, numbers).toLowerCase()}</p>
      <ReviewForm m={m} points={workEnvContent(user.pack).review.map((p) => p.text[lang])} />
    </>
  );
}
