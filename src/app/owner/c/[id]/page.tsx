import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { companyForOwner } from "@/core/company-store";
import { endsSoon, standingOf } from "@/core/company-status";
import { toIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt, langOf } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isOwner } from "@/core/owner";
import { MODULES } from "@/modules/registry";
import { packOf } from "@/packs/registry";
import { planOf } from "@/core/plan";
import { AskDoneButton, CompanyStatusForm, EraseCompanyForm, LockButton, PlanForm, UserHelp } from "../../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.owner.title, robots: { index: false } };
}

/**
 * En kund på ägarsidan (docs/kunder.md): läget, uppgifterna och användarna, med det ägaren kan hjälpa till med
 * vid rätt person. Bara för den som har öppnat ägarsidan: annars leder sidan dit.
 */
export default async function OwnerCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isOwner())) redirect("/owner?tab=customers");
  const { m, lang } = await getT();
  const o = m.owner;
  const words = o as Record<string, string>;
  const company = await companyForOwner((await params).id.slice(0, 60));
  if (!company) notFound();
  const now = new Date();
  const standing = standingOf(company, now);
  const until = company.activeUntil ? toIso(company.activeUntil) : "";
  const label = standing === "paused" ? o.status_PAUSED : words[`status_${company.status}`]!;
  const people = company.units.flatMap((u) => u.users);
  const on = MODULES.filter((mod) => company.modules.includes(mod.key)).map((mod) => mod.menu.label[lang]);
  // Avtalet (src/core/plan.ts): vad som ingår. Demons moduler går inte att tilldela.
  const plan = planOf(company.included);
  const offered = MODULES.filter((mod) => !mod.demoOnly);
  const nameOf = (key: string) => MODULES.find((mod) => mod.key === key)?.name[lang] ?? key;
  const facts: [string, string][] = [
    [o.factPack, packOf(company.pack).name[lang]],
    [o.factPlan, plan ? fmt(o.factPlanSome, { n: plan.modules.length }) : o.factPlanAll],
    [o.factLanguage, langOf(company.language) === "en" ? m.settings.langEn : m.settings.langSv],
    [o.factCreated, formatDay(company.createdAt, now, lang)],
    [o.factUntil, until || o.factNoUntil],
    [o.factPeople, String(people.filter((p) => p.active).length)],
    [o.factTwoStep, company.requireTwoStep ? o.factYes : o.factNo],
    [o.factUpload, company.fileUpload ? o.factYes : o.factNo],
  ];
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className="relative mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-5 py-8">
        <div className="flex items-center justify-between gap-4">
          <Link href="/"><Logo name={m.app.short} /></Link>
          <LockButton o={o} />
        </div>
        <div className="flex flex-col gap-2">
          <Link href="/owner?tab=customers" className="btn-text self-start">← {o.backToCustomers}</Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="h1">{company.name}</h1>
            <Chip tone={standing === "active" ? "ok" : standing === "trial" ? "brand" : standing === "paused" ? "warn" : "danger"}>{label}</Chip>
            {endsSoon(company, now) && <Chip tone="warn">{fmt(o.nowEnds, { day: until })}</Chip>}
          </div>
          {company.ownerNote && <p className="max-w-[75ch] break-words text-muted">{company.ownerNote.note}</p>}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section aria-labelledby="c-status" className="card flex flex-col gap-3 p-6">
            <h2 id="c-status" className="h2">{o.statusChange}</h2>
            <CompanyStatusForm o={o} id={company.id} status={company.status} until={until} note={company.ownerNote?.note ?? ""} />
          </section>

          <section aria-labelledby="c-facts" className="card flex flex-col gap-3 p-6">
            <h2 id="c-facts" className="h2">{o.factsTitle}</h2>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
              {facts.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-sm text-muted">{key}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
              <div className="contents">
                <dt className="text-sm text-muted">{o.factModules}</dt>
                <dd className="font-medium">{on.join(", ") || "–"}</dd>
              </div>
            </dl>
            <div><a href={`/owner/export?company=${company.id}`} className="btn-secondary">{m.exportAll.ownerLink}</a></div>
          </section>

          <section aria-labelledby="c-plan" className="card flex flex-col gap-3 p-6">
            <h2 id="c-plan" className="h2">{o.planTitle}</h2>
            <p className="max-w-[65ch] text-sm text-muted">{o.planLead}</p>
            <PlanForm
              o={o}
              id={company.id}
              all={!plan}
              included={plan ? plan.modules : offered.map((mod) => mod.key)}
              extended={plan ? plan.extended : offered.filter((mod) => mod.extended).map((mod) => mod.key)}
              modules={offered.map((mod) => ({ key: mod.key, name: mod.name[lang], hasExtended: !!mod.extended, on: company.modules.includes(mod.key) }))}
            />
          </section>

          <section aria-labelledby="c-asks" className="card flex flex-col gap-3 p-6">
            <h2 id="c-asks" className="h2">{o.asksTitle}</h2>
            {company.moduleRequests.length === 0 ? (
              <p className="text-sm text-muted">{o.asksNone}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {company.moduleRequests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">{fmt(r.extended ? o.askLineExtended : o.askLine, { name: nameOf(r.moduleKey), day: formatDay(r.createdAt, now, lang), by: r.byName })}</span>
                      <a href={`mailto:${r.byEmail}`} className="id break-all text-sm text-brand-text underline">{r.byEmail}</a>
                    </div>
                    <AskDoneButton id={r.id} label={o.askDone} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="c-people" className="card flex flex-col gap-3 p-6 lg:col-span-2">
            <h2 id="c-people" className="h2">{o.peopleTitle}</h2>
            <p className="max-w-[75ch] text-sm text-muted">{o.peopleLead}</p>
            {company.units.map((unit) => (
              <div key={unit.id} className="flex flex-col gap-1">
                {company.units.length > 1 && <h3 className="font-semibold">{unit.name}</h3>}
                {unit.users.length === 0 ? (
                  <p className="text-sm text-muted">{o.peopleNone}</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-line">
                    {unit.users.map((p) => {
                      const chosen = p.account.passwordHash !== "";
                      return (
                        <li key={p.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-3">
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="flex flex-wrap items-center gap-2">
                              <b className="font-semibold">{p.name}</b>
                              <Chip tone="neutral">{m.roles[p.role]}</Chip>
                              {!p.active && <Chip tone="neutral">{o.peopleOff}</Chip>}
                              {p.account.twoStepAt && <Chip tone="ok">{o.peopleTwoStep}</Chip>}
                              {p.active && !chosen && <Chip tone="warn">{o.peopleNoPassword}</Chip>}
                            </span>
                            <a href={`mailto:${p.account.email}`} className="id break-all text-sm text-brand-text underline">{p.account.email}</a>
                          </div>
                          {p.active && <UserHelp t={m.twoStep} email={p.account.email} name={p.name} twoStep={!!p.account.twoStepAt} canLogIn />}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </section>

          {company.status === "CLOSED" && (
            <section aria-labelledby="c-erase" className="card flex flex-col gap-3 p-6 lg:col-span-2">
              <h2 id="c-erase" className="h2 text-danger">{o.eraseTitle}</h2>
              <EraseCompanyForm o={o} id={company.id} back />
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
