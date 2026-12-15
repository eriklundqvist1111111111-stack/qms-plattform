import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { logsContent } from "@/modules/logs/content-for";
import { formPoints } from "@/modules/logs/form-points";
import { LogForm } from "@/modules/logs/log-form";
import { messages } from "@/modules/logs/messages";
import { loadPoints } from "@/modules/logs/store";
import { logReadings } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].logTitle };
}

/** Logga mätvärden för alla mätpunkter på en gång. Det som är dags att mäta står först. Alla som kan skriva. */
export default async function LogAllPage() {
  const user = await requireModule("logs", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const points = await withUnit(user.unitId, () => loadPoints(new Date(), { active: true }));
  const first = (s: string) => (s === "out" ? 0 : s === "due" || s === "new" ? 1 : 2);
  const sorted = [...points].sort((a, b) => first(a.state) - first(b.state));
  return (
    <>
      <Hero eyebrow={m.title} title={m.logTitle} summary={m.logLead}>
        <Link href="/logs" className="btn-on-fade">{m.back}</Link>
      </Hero>
      {sorted.length === 0 ? <p className="text-muted">{m.emptyReader}</p> : <div className="max-w-xl"><LogForm m={m} points={formPoints(sorted, logsContent(user.pack), m, lang)} action={logReadings.bind(null, null)} askName={false} /></div>}
    </>
  );
}
