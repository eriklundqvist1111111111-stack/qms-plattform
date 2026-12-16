import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { ACCESS_ROLES, LEVELS, levelFor, maxLevel } from "@/core/access";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { enabledModules } from "@/core/modules";
import { MODULES } from "@/modules/registry";
import { LevelSelect } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.access.title };
}

/**
 * Behörighet per roll (docs/grunden.md): för varje påslagen modul och roll väljer den ansvariga Ser inte, Ser
 * eller Arbetar. Den ansvariga har alltid allt, och en läsare kan aldrig få arbeta.
 */
export default async function AccessPage() {
  const user = await requireUser({ admin: true });
  const { m, lang } = await getT();
  const a = m.access;
  const mods = enabledModules(MODULES, user);
  const words = { none: a.none, read: a.read, write: a.write };
  return (
    <>
      <Hero eyebrow={m.nav.settings} title={a.title} summary={a.lead}>
        <Link href="/settings" className="btn-on-fade">{m.nav.settings}</Link>
      </Hero>

      <section aria-labelledby="access-table-title" className="card flex flex-col gap-3 p-6">
        <h2 id="access-table-title" className="h2">{a.title}</h2>
        {mods.length === 0 ? (
          <p className="text-muted">{a.noModules}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th scope="col" className="rounded-l-xl px-3 py-2.5 font-semibold">{a.module}</th>
                  {ACCESS_ROLES.map((r, i) => <th key={r} scope="col" className={`px-2 py-2.5 font-semibold ${i === ACCESS_ROLES.length - 1 ? "rounded-r-xl" : ""}`}>{m.roles[r]}</th>)}
                </tr>
              </thead>
              <tbody>
                {mods.map((mod) => (
                  <tr key={mod.key} className="border-t border-line first:border-t-0">
                    <th scope="row" className="px-3 py-2 text-left font-semibold">{mod.name[lang]}</th>
                    {ACCESS_ROLES.map((r) => (
                      <td key={r} className="px-2 py-2">
                        <LevelSelect
                          role={r} moduleKey={mod.key} value={levelFor(r, mod.key, user.access)} failed={m.common.saveFailed}
                          label={fmt(a.cell, { role: m.roles[r], module: mod.name[lang] })}
                          options={LEVELS.filter((l) => l !== "write" || maxLevel(r) === "write").map((l) => ({ value: l, label: words[l] }))}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="access-help-title" className="bg-soft-card flex flex-col gap-2 rounded-2xl p-6">
        <h2 id="access-help-title" className="h2 text-brand-deep">{a.read} / {a.write} / {a.none}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-6 text-sm leading-relaxed">
          {[a.helpNone, a.helpRead, a.helpWrite, a.helpReader, a.helpOther, a.helpQr].map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>
    </>
  );
}
