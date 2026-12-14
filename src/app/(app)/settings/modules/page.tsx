import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { availableModules, isModuleOn, linkStatus } from "@/core/modules";
import { isAdmin } from "@/core/roles";
import { MODULES } from "@/modules/registry";
import { ModuleToggle } from "./toggle";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.modules.title };
}

/** Moduler: den ansvariga slår på och av. Avstängda moduler syns bara här. */
export default async function ModulesPage() {
  const user = await requireUser();
  if (!isAdmin(user.role)) redirect("/settings");
  const { m, lang } = await getT();
  const t = m.modules;
  const mods = availableModules(MODULES, user);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="h1">{t.title}</h1>
        <p className="max-w-[62ch] text-muted">{t.lead}</p>
      </div>

      <section className="flex flex-col gap-2 rounded-2xl bg-night p-6 text-night-ink">
        <h2 className="h2">{t.coreTitle}</h2>
        <p className="text-sm leading-5 text-night-muted">{t.coreText}</p>
      </section>

      {mods.length === 0 ? (
        <p className="card p-6 text-muted">{t.none}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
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
                {links.length > 0 && (
                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <h3 className="caption">{t.links}</h3>
                    {links.map((l) => (
                      <div key={l.text} className="flex flex-col items-start gap-1">
                        <Chip tone={l.on ? "ok" : "neutral"}>{l.on ? t.linkOn : fmt(t.linkOff, { name: l.other })}</Chip>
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
    </div>
  );
}
