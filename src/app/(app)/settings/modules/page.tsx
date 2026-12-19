import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { levelOf } from "@/core/levels";
import { availableModules, isModuleOn, linkStatus, offeredModules } from "@/core/modules";
import { extendedIncluded, isIncluded } from "@/core/plan";
import { isAdmin } from "@/core/roles";
import { MODULES } from "@/modules/registry";
import { packOf } from "@/packs/registry";
import { AskButton, LevelPicker, ModuleToggle } from "./toggle";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.modules.title };
}

/**
 * Moduler: den ansvariga slår på och av bland dem som ingår i avtalet (src/core/plan.ts). Avstängda moduler, och
 * de som inte ingår, syns bara här: aldrig i menyn eller i arbetet.
 */
export default async function ModulesPage() {
  const user = await requireUser();
  if (!isAdmin(user.role)) redirect("/settings");
  const { m, lang } = await getT();
  const t = m.modules;
  const mods = availableModules(MODULES, user);
  // Det som finns men inte ingår i avtalet: visas sist, utan reglage, med en knapp för att fråga.
  const more = offeredModules(MODULES, user).filter((mod) => !isIncluded(user, mod.key));
  return (
    <>
      <Hero eyebrow={m.settings.title} title={t.title} summary={t.lead} />

      <section className="bg-soft-card flex flex-col gap-2 rounded-2xl p-6">
        <h2 className="h2 text-brand-deep">{t.coreTitle}</h2>
        <p className="text-sm text-muted">{t.coreText}</p>
      </section>

      <section className="card flex flex-col gap-2 p-6">
        <h2 className="h2">{fmt(t.packTitle, { name: packOf(user.pack).name[lang] })}</h2>
        <p className="text-sm text-muted">{t.packText}</p>
      </section>

      {more.length > 0 && (
        <div>
          <h2 id="modules-yours" className="h2">{t.yours}</h2>
          <p className="text-sm text-muted">{t.yoursLead}</p>
        </div>
      )}
      {mods.length === 0 ? (
        <p className="card p-6 text-muted">{t.none}</p>
      ) : (
        <ul aria-labelledby={more.length > 0 ? "modules-yours" : undefined} className="grid gap-3 md:grid-cols-2">
          {mods.map((mod) => {
            const on = isModuleOn(MODULES, user, mod.key);
            const links = linkStatus(MODULES, user, mod, lang);
            return (
              <li key={mod.key} className="card flex flex-col gap-3 p-5">
                <div className="flex items-center gap-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 className="font-semibold">{mod.name[lang]}</h2>
                    <p className="text-sm leading-5 text-muted">{mod.short[lang]}</p>
                  </div>
                  <ModuleToggle
                    moduleKey={mod.key}
                    on={on}
                    label={fmt(on ? t.turnOff : t.turnOn, { name: mod.name[lang] })}
                    words={{ on: m.common.on, off: m.common.off, failed: m.common.saveFailed }}
                  />
                </div>
                {mod.demoOnly && <div><Chip tone="info">{t.demoOnly}</Chip></div>}
                {/* Nivån (src/core/levels.ts): bara för moduler som har en utökad nivå, och bara när modulen är på. */}
                {mod.extended && on && !extendedIncluded(user, mod.key) && (
                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <h3 className="caption">{t.level}</h3>
                    <p className="text-sm leading-5 text-muted"><b className="font-semibold text-ink">{t.levelExtended}:</b> {mod.extended[lang]}</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <Chip tone="neutral">{t.notIncluded}</Chip>
                      <span className="text-sm">{t.extendedNot}</span>
                    </div>
                    <AskButton moduleKey={mod.key} extended label={fmt(t.askExtended, { name: mod.name[lang] })} failed={m.common.saveFailed} />
                  </div>
                )}
                {mod.extended && on && extendedIncluded(user, mod.key) && (
                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <h3 className="caption">{t.level}</h3>
                    <LevelPicker moduleKey={mod.key} level={levelOf(user, mod.key)} name={mod.name[lang]} words={{ title: t.level, simple: t.levelSimple, extended: t.levelExtended, failed: m.common.saveFailed }} />
                    <p className="text-sm leading-5 text-muted"><b className="font-semibold text-ink">{t.levelExtended}:</b> {mod.extended[lang]}</p>
                    <p className="text-sm leading-5 text-muted">{t.levelKeep}</p>
                  </div>
                )}
                {links.length > 0 && (
                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <h3 className="caption">{t.links}</h3>
                    {links.map((l) => (
                      <div key={l.text} className="flex flex-col items-start gap-1">
                        <Chip tone={l.on ? "brand" : "neutral"}>{l.on ? t.linkOn : fmt(t.linkOff, { name: l.other })}</Chip>
                        <span className="text-sm leading-5">{l.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {more.length > 0 && (
        <section aria-labelledby="modules-more" className="flex flex-col gap-3">
          <div>
            <h2 id="modules-more" className="h2">{t.more}</h2>
            <p className="text-sm text-muted">{t.moreLead}</p>
          </div>
          <ul aria-labelledby="modules-more" className="grid gap-3 md:grid-cols-2">
            {more.map((mod) => (
              <li key={mod.key} className="bg-soft-card flex flex-col gap-3 rounded-2xl p-5">
                <div className="flex items-start gap-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h3 className="font-semibold">{mod.name[lang]}</h3>
                    <p className="text-sm leading-5 text-muted">{mod.short[lang]}</p>
                  </div>
                  <Chip tone="neutral">{t.notIncluded}</Chip>
                </div>
                <AskButton moduleKey={mod.key} label={fmt(t.ask, { name: mod.name[lang] })} failed={m.common.saveFailed} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
