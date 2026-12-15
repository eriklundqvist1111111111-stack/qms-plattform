import { Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { crisisContent } from "@/modules/crisis/content-for";
import { messages } from "@/modules/crisis/messages";
import { NATIONAL_NUMBERS, planState, shownRoutines, stateLabel, stateTone, telHref } from "@/modules/crisis/rules";
import { loadCrisis, warnDaysFor } from "@/modules/crisis/store";
import { requireModule } from "@/modules/guard";
import { AdoptButton, OfflineCopy } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/**
 * Krisplanen: vad man gör, steg för steg, och telefonlistan. Sidan sparas i mobilen och går att öppna utan
 * täckning. Därför fungerar rutinerna och numren utan skript: de är vanliga utfällbara delar och länkar.
 */
export default async function CrisisPage() {
  const user = await requireModule("crisis");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const content = crisisContent(user.pack);
  const { crisis, warnDays } = await withUnit(user.unitId, async () => ({ crisis: await loadCrisis(), warnDays: await warnDaysFor(user.unitId) }));
  const state = planState(crisis.adoptedAt ? todayIso(crisis.adoptedAt) : null, todayIso(now), warnDays);
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const routines = shownRoutines(content, crisis.saved, lang);
  const phones = [...crisis.contacts, ...NATIONAL_NUMBERS.map((n, i) => ({ id: `national-${i}`, label: n.label[lang], phone: n.phone }))];

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={state.kind === "never" ? m.summaryNever : fmt(m.summaryAdopted, { day: day(state.adoptedAt), next: day(state.nextAt) })}>
        <Link href="/crisis/print" className="btn-on-fade">{m.printOpen}</Link>
        {isAdmin(user.role) && <Link href="/crisis/edit" className="btn-light">{m.edit}</Link>}
      </Hero>
      <OfflineCopy m={m} />

      <a href="tel:112" className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-danger text-2xl font-semibold text-on-brand">
        <Phone aria-hidden="true" /> {m.call112}
      </a>

      <section aria-labelledby="crisis-routines-title" className="flex flex-col gap-3">
        <h2 id="crisis-routines-title" className="h2">{m.routinesTitle}</h2>
        {routines.map((r) => (
          <details key={r.key} className="card px-5 py-2">
            <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold">{r.title}</summary>
            <ol className="flex list-decimal flex-col gap-2.5 pt-1 pb-3 pl-6 leading-relaxed marker:font-semibold">
              {r.steps.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          </details>
        ))}
      </section>

      <section aria-labelledby="crisis-phones-title" className="card flex flex-col gap-2 p-6">
        <h2 id="crisis-phones-title" className="h2">{m.phonesTitle}</h2>
        <ul className="flex flex-col divide-y divide-line">
          {phones.map((c) => (
            <li key={c.id}>
              <a href={telHref(c.phone)} className="flex min-h-14 items-center gap-3 py-2">
                <Phone size={18} aria-hidden="true" className="shrink-0 text-brand-text" />
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{c.label}</span>
                  <span className="text-sm text-muted">{c.phone}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        {crisis.contacts.length === 0 && <p className="text-sm font-semibold">{m.phonesEmpty}</p>}
        <p className="text-sm text-muted">{content.privacy[lang]}</p>
      </section>

      <section aria-labelledby="crisis-status-title" className="no-print card flex flex-col gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="crisis-status-title" className="h2">{m.statusTitle}</h2>
          <Chip tone={stateTone(state)}>{stateLabel(state, m)}</Chip>
        </div>
        <p>{state.kind === "never" ? m.neverText : fmt(m.adoptedText, { day: day(state.adoptedAt), name: crisis.adoptedBy || m.someone, next: day(state.nextAt) })}</p>
        {isAdmin(user.role) && (
          <>
            <p className="text-sm text-muted">{m.adoptHelp}</p>
            <AdoptButton m={m} again={state.kind !== "never"} />
          </>
        )}
      </section>
    </>
  );
}
