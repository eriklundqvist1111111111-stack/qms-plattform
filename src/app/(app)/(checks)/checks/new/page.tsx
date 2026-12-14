import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import { requireModule } from "@/modules/guard";
import { packOf } from "@/packs/registry";
import { NewChecklistForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newChecklist };
}

/** Ny checklista, tom eller från ett av paketets förslag (?template=…). Bara den ansvariga. */
export default async function NewChecklistPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const user = await requireModule("checks", { admin: true });
  const m = messages[user.lang];
  const lang = user.lang;
  const templates = packOf(user.pack).content.checks?.templates ?? [];
  const wanted = (await searchParams).template;
  const chosen = templates.find((t) => t.key === wanted);
  const prefill = chosen ? { name: chosen.name[lang], note: chosen.note?.[lang] ?? "", items: chosen.items.map((i) => i[lang]), interval: chosen.interval } : undefined;
  const { people, places } = await withUnit(user.unitId, async () => ({
    people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    places: await prisma.place.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  }));
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.newChecklist}>
        <Link href="/checks" className="btn-on-fade">{m.back}</Link>
      </Hero>
      {templates.length > 0 && (
        <nav aria-labelledby="chk-templates-title" className="bg-soft-card flex flex-col gap-3 rounded-2xl p-6">
          <div className="flex flex-col gap-0.5">
            <h2 id="chk-templates-title" className="h2 text-brand-deep">{m.templatesTitle}</h2>
            <p className="text-sm text-muted">{m.templatesHelp}</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {[{ key: "", name: m.templateEmpty }, ...templates.map((t) => ({ key: t.key, name: t.name[lang] }))].map((t) => {
              const on = (chosen?.key ?? "") === t.key;
              return (
                <li key={t.key}>
                  <Link href={t.key ? `/checks/new?template=${t.key}` : "/checks/new"} aria-current={on ? "true" : undefined} className={`flex min-h-12 items-center rounded-full px-4 font-semibold ${on ? "bg-brand text-on-brand" : "bg-card text-brand-text hover:bg-surface-2"}`}>
                    {t.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      <section className="card p-6">
        <NewChecklistForm key={chosen?.key ?? "empty"} m={m} people={people} places={places} today={todayIso()} prefill={prefill} />
      </section>
    </>
  );
}
