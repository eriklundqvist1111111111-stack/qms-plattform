import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { crisisContent } from "@/modules/crisis/content-for";
import { messages } from "@/modules/crisis/messages";
import { shownRoutines } from "@/modules/crisis/rules";
import { loadCrisis } from "@/modules/crisis/store";
import { requireModule } from "@/modules/guard";
import { ContactForm, RemoveContact, RoutineForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].editTitle };
}

/** Telefonlistan och rutinernas steg. Bara den ansvariga. */
export default async function EditCrisisPage() {
  const user = await requireModule("crisis", { admin: true });
  const { lang } = await getT();
  const m = messages[lang];
  const content = crisisContent(user.pack);
  const { saved, contacts } = await withUnit(user.unitId, () => loadCrisis());
  const routines = shownRoutines(content, saved, lang);

  return (
    <>
      <Hero eyebrow={m.title} title={m.editTitle}>
        <Link href="/crisis" className="btn-on-fade">{m.back}</Link>
      </Hero>

      <section aria-labelledby="crisis-edit-phones-title" className="card flex flex-col gap-3 p-6">
        <h2 id="crisis-edit-phones-title" className="h2">{m.phonesTitle}</h2>
        <p className="text-sm text-muted">{m.editPhonesLead} {content.privacy[lang]}</p>
        {contacts.length > 0 && (
          <ul className="flex flex-col divide-y divide-line">
            {contacts.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{c.label}</span>
                  <span className="text-sm text-muted">{c.phone}</span>
                </span>
                <RemoveContact m={m} id={c.id} label={c.label} />
              </li>
            ))}
          </ul>
        )}
        <div className="max-w-xl"><ContactForm m={m} suggestions={content.contacts.map((c) => c[lang])} /></div>
      </section>

      <section aria-labelledby="crisis-edit-routines-title" className="flex flex-col gap-3">
        <h2 id="crisis-edit-routines-title" className="h2">{m.editRoutinesTitle}</h2>
        <p className="text-sm text-muted">{m.editRoutinesLead}</p>
        {routines.map((r) => (
          <details key={r.key} className="card px-5 py-2">
            <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-3 font-semibold">
              {r.title}
              <Chip tone={r.own ? "brand" : "neutral"}>{r.own ? m.routineOwn : m.routineProposal}</Chip>
            </summary>
            <RoutineForm m={m} routine={r.key} steps={r.steps} own={r.own} />
          </details>
        ))}
      </section>
    </>
  );
}
