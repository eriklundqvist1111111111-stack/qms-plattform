import { isExtended } from "@/core/levels";
import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/reports/messages";
import { reportSettings } from "@/modules/reports/store";
import { SettingsForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].settingsTitle };
}

/** Hur ärenden ska stängas på enheten. Bara den ansvariga. */
export default async function ReportSettingsPage() {
  const user = await requireModule("reports", { admin: true });
  const m = messages[user.lang];
  const settings = await withUnit(user.unitId, () => reportSettings());
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.settingsTitle} summary={m.settingsLead}>
        <Link href="/reports" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card p-6">
        <SettingsForm m={m} verifyByOther={settings.verifyByOther} followUpDays={isExtended(user, "reports") ? settings.followUpDays : null} />
      </section>
    </>
  );
}
