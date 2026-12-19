import { MODULES } from "@/modules/registry";
import { listModuleRequests } from "@/core/module-requests";
import { photosInDatabase } from "@/modules/reports/photo-store";
import { backupConfigured, storageKind } from "@/core/storage";
import { fileStats, purgeAfterDays } from "@/core/stored-files";
import { getProvider } from "@/core/provider";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Chip } from "@/components/app/chip";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { jobState } from "@/core/alarm-rules";
import { endsSoon, matchesFilter, SOON_DAYS, standingOf } from "@/core/company-status";
import { alarmMailOn, DAILY_JOB, jobRun, openErrors } from "@/core/alarms";
import { erasedCompanies, listCompanies } from "@/core/company-store";
import { DEMO_PEOPLE, DEMOS } from "@/core/demo";
import { listDemoRequests } from "@/core/demo-request-store";
import { requestStatus } from "@/core/demo-requests";
import { formatDay, formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { INVITE_DAYS } from "@/core/invitations";
import { toIso } from "@/core/dates";
import { ownerKey, ownerStage } from "@/core/owner";
import { ownerCodesLeft, ownerTwoStepSince, pendingOwnerSecret } from "@/core/owner-two-step";
import { BACKUP_CODES, grouped, otpauthUrl } from "@/core/totp";
import { twoStepAvailable } from "@/core/two-step";
import { packOf, PACKS } from "@/packs/registry";
import { AddForm, CompanyForm, KeyForm, LockButton, RequestActions, ResolveAlarmButton, ResolveAllAlarmsButton, TestAlarmButton, VerifyFilesButton, OwnerCodeForm, OwnerTwoStepPanel, ProviderForm } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.owner.title, robots: { index: false } };
}

/** Ägarsidan (docs/demo.md): anmälningarna till demon, och företagen. Öppnas med nyckeln i OWNER_KEY. */
const TABS = ["overview", "customers", "demo", "ops", "settings"] as const;
type Tab = (typeof TABS)[number];
const SHOWS = ["all", "soon", "trial", "active", "paused", "closed"] as const;

export default async function OwnerPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; show?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "overview";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const show = SHOWS.includes(sp.show as (typeof SHOWS)[number]) ? (sp.show as string) : "all";
  const { m, lang } = await getT();
  const o = m.owner;
  const stage = await ownerStage();
  const open = stage === "open";
  // Ägarsidans eget andra steg (docs/sakerhet.md).
  const t = m.twoStep;
  const stepSince = open ? await ownerTwoStepSince() : null;
  const stepSecret = open && !stepSince ? await pendingOwnerSecret() : null;
  const stepPending = stepSecret ? { svg: await QRCode.toString(otpauthUrl(`${m.app.short} ${m.owner.title}`, "owner", stepSecret), { type: "svg", margin: 1, errorCorrectionLevel: "M" }), key: grouped(stepSecret) } : null;
  const stepLeft = stepSince ? await ownerCodesLeft() : 0;
  const now = new Date();
  const requests = open ? await listDemoRequests() : [];
  const asks = open ? await listModuleRequests() : [];
  const companies = open ? await listCompanies() : [];
  const erased = open ? await erasedCompanies() : [];
  const a = m.alarms;
  const alarms = open ? await openErrors() : [];
  const files = open && tab === "ops" ? await fileStats() : { files: 0, deleted: 0 };
  const photosLeft = open && tab === "ops" ? await photosInDatabase() : 0;
  const provider = await getProvider();
  const run = open ? await jobRun(DAILY_JOB) : null;
  const job = jobState(run, now);
  const words = o as Record<string, string>;
  // Lägesraden och siffrorna på flikarna: det som behöver ägaren just nu.
  const fresh = requests.filter((r) => requestStatus(r, now) === "new");
  const soon = companies.filter((c) => endsSoon(c, now)).sort((x, y) => x.activeUntil!.getTime() - y.activeUntil!.getTime());
  const pausedNow = companies.filter((c) => standingOf(c, now) === "paused");
  const count = (standing: string) => companies.filter((c) => standingOf(c, now) === standing).length;
  const badge: Partial<Record<Tab, number>> = { customers: soon.length + pausedNow.length, demo: fresh.length, ops: alarms.length };
  // Kundlistan: sökning på namnet, och ett val av läge.
  const needle = q.toLowerCase();
  const listed = companies.filter((c) => (!q || c.name.toLowerCase().includes(needle) || c.accounts.some((acc) => acc.email.includes(needle))) && matchesFilter(c, show, now));
  const showHref = (next: string) => `/owner?tab=customers${next === "all" ? "" : `&show=${next}`}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className={`relative mx-auto flex min-h-screen flex-col gap-6 px-5 py-8 ${open ? "max-w-6xl" : "max-w-sm justify-center"}`}>
        <div className="flex items-center justify-between gap-4">
          <Link href="/"><Logo name={m.app.short} /></Link>
          {open && <LockButton o={o} />}
        </div>
        {!ownerKey() ? (
          <p role="alert" className="glass rounded-[32px] p-6 font-semibold">{o.notSet}</p>
        ) : stage === "code" ? (
          <OwnerCodeForm o={o} t={t} login={m.login} />
        ) : !open ? (
          <KeyForm o={o} />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="h1">{o.title}</h1>
              <p className="text-muted">{o.lead}</p>
            </div>
            {/* Flikarna: det dagliga för sig, och det som sällan rörs under Inställningar. */}
            <nav aria-label={o.tabsLabel} className="flex flex-wrap gap-2">
              {TABS.map((key) => (
                <Link key={key} href={key === "overview" ? "/owner" : `/owner?tab=${key}`} aria-current={tab === key ? "page" : undefined} className={`flex min-h-12 items-center gap-2 rounded-full border px-5 text-[15px] font-semibold ${tab === key ? "bg-fade shadow-brand on-fade border-transparent text-on-brand" : "border-control bg-card text-ink hover:bg-surface-2"}`}>
                  {words[`tab_${key}`]}
                  {badge[key] ? <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tab === key ? "bg-card/25" : "bg-brand-deep text-on-brand"}`}>{badge[key]}<span className="sr-only"> {o.tabBadge}</span></span> : null}
                </Link>
              ))}
            </nav>
            <div className="grid items-start gap-6 lg:grid-cols-2">
            {tab === "overview" && (
              <>
                <section aria-labelledby="owner-now" className="flex flex-col gap-4 lg:col-span-2">
                  <h2 id="owner-now" className="h2">{o.nowTitle}</h2>
                  <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { key: "demo", title: o.nowRequests, n: fresh.length, text: fresh.length ? o.nowRequestsText : o.nowRequestsNone, alert: fresh.length > 0, tone: "brand" as const },
                      { key: "ops", title: a.title, n: alarms.length, text: alarms.length ? fmt(a.open, { n: alarms.length }) : a.none, alert: alarms.length > 0, tone: "danger" as const },
                      { key: "customers&show=soon", title: o.nowSoon, n: soon.length, text: soon.length ? fmt(o.nowSoonText, { days: SOON_DAYS }) : fmt(o.nowSoonNone, { days: SOON_DAYS }), alert: soon.length > 0, tone: "warn" as const },
                      { key: "ops", title: a.jobTitle, n: null, text: job === "never" ? a.job_never : job === "failed" ? o.nowJobFailed : job === "late" ? o.nowJobLate : o.nowJobOk, alert: job === "failed" || job === "late", tone: "danger" as const },
                    ].map((card) => (
                      <li key={card.title}>
                        <Link href={`/owner?tab=${card.key}`} className="card flex h-full flex-col gap-2 p-5 hover:bg-surface-2">
                          <span className="flex items-center justify-between gap-3">
                            <b className="font-semibold">{card.title}</b>
                            <Chip tone={card.alert ? card.tone : "ok"}>{card.alert ? o.nowLook : o.nowCalm}</Chip>
                          </span>
                          {card.n !== null && <span className="text-[40px] leading-[44px] font-bold text-brand-deep">{card.n}</span>}
                          <span className="text-sm text-muted">{card.text}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
                <section aria-labelledby="owner-customers-now" className="card flex flex-col gap-3 p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 id="owner-customers-now" className="h2">{o.nowCustomers}</h2>
                    <Link href="/owner?tab=customers" className="text-sm font-semibold text-brand-text underline">{o.nowShowAll}</Link>
                  </div>
                  <p className="text-muted">{fmt(o.nowCounts, { active: count("active"), trial: count("trial"), paused: count("paused"), closed: count("closed") })}</p>
                  {soon.length + pausedNow.length === 0 ? (
                    <p className="text-sm text-muted">{o.nowCustomersCalm}</p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-line">
                      {[...pausedNow, ...soon].map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                          <span className="font-semibold">{c.name}</span>
                          <Chip tone={standingOf(c, now) === "paused" ? "warn" : "brand"}>{standingOf(c, now) === "paused" ? o.status_PAUSED : fmt(o.nowEnds, { day: toIso(c.activeUntil!) })}</Chip>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <section aria-labelledby="owner-asks-now" className="card flex flex-col gap-3 p-6">
                  <h2 id="owner-asks-now" className="h2">{o.nowAsks}</h2>
                  {asks.length === 0 ? (
                    <p className="text-sm text-muted">{o.nowAsksNone}</p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-line">
                      {asks.slice(0, 8).map((r) => (
                        <li key={r.id} className="flex flex-col py-2.5">
                          <Link href={`/owner/c/${r.companyId}`} className="font-semibold text-brand-text underline">
                            {fmt(o.nowAskLine, { company: r.company.name, name: `${MODULES.find((mod) => mod.key === r.moduleKey)?.name[lang] ?? r.moduleKey}${r.extended ? ` (${m.modules.levelExtended})` : ""}` })}
                          </Link>
                          <span className="text-[13px] text-muted">{fmt(o.requested, { date: formatDay(r.createdAt, now, lang) })}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <section aria-labelledby="owner-requests-now" className="card flex flex-col gap-3 p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 id="owner-requests-now" className="h2">{o.nowRequests}</h2>
                    <Link href="/owner?tab=demo" className="text-sm font-semibold text-brand-text underline">{o.nowShowAll}</Link>
                  </div>
                  {fresh.length === 0 ? (
                    <p className="text-sm text-muted">{o.nowRequestsNone}</p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-line">
                      {fresh.slice(0, 5).map((r) => (
                        <li key={r.id} className="flex flex-col py-2.5">
                          <span className="font-semibold">{r.name}, {r.company}</span>
                          <span className="text-[13px] text-muted">{fmt(o.requested, { date: formatDay(r.createdAt, now, lang) })}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
            {tab === "demo" && (
            <section aria-labelledby="requests" className="card flex flex-col gap-3 p-6">
              <h2 id="requests" className="h2">{o.requests}</h2>
              {requests.length === 0 ? (
                <p className="text-muted">{o.empty}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {requests.map((r) => {
                    const status = requestStatus(r, now);
                    return (
                      <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                          <span className="font-semibold">{r.name}</span>
                          <span className="text-sm">{r.company}</span>
                          <a href={`mailto:${r.email}`} className="id break-all text-brand-text underline">{r.email}</a>
                          <span className="text-[13px] text-muted">
                            {fmt(o.requested, { date: formatDay(r.createdAt, now, lang) })}
                            {status !== "new" && r.uses > 0 ? ` · ${fmt(o.opened, { n: r.uses })}` : ""}
                          </span>
                        </div>
                        <Chip tone={status === "new" ? "brand" : status === "active" ? "ok" : "neutral"}>
                          {status === "new" ? o.statusNew : status === "active" ? fmt(o.statusActive, { date: formatDay(r.expiresAt!, now, lang) }) : o.statusExpired}
                        </Chip>
                        <RequestActions o={o} remove={m.common.remove} id={r.id} hasLink={status !== "new"} />
                      </li>
                    );
                  })}
                </ul>
              )}
              <details className="rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {o.addTitle}</summary>
                <AddForm o={o} s={m.start} add={m.common.add} />
              </details>
            </section>
            )}
            {tab === "demo" && (
            <section aria-labelledby="demos" className="card flex flex-col gap-3 p-6">
              <h2 id="demos" className="h2">{o.demosTitle}</h2>
              <p className="max-w-[65ch] text-muted">{o.demosLead}</p>
              <ul className="flex flex-col divide-y divide-line">
                {DEMOS.map((d) => (
                  <li key={d.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                      <span className="font-semibold">{d.name}</span>
                      <span className="text-[13px] text-muted">
                        {packOf(d.pack).name[lang]} · {o.demoAs}{" "}
                        {(["staff", "safety", "reader"] as const).map((r, i) => (
                          <span key={r}>{i > 0 && ", "}<a href={`/owner/demo?pack=${d.key}&role=${r}`} className="text-brand-text underline">{m.roles[DEMO_PEOPLE[r].role]}</a></span>
                        ))}
                      </span>
                    </div>
                    <a href={`/owner/demo?pack=${d.key}`} className="btn-secondary">{fmt(o.demoOpen, { name: d.name })}</a>
                  </li>
                ))}
              </ul>
            </section>
            )}
            {tab === "customers" && (
            <section aria-labelledby="companies" className="card lg:col-span-2 flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="companies" className="h2">{o.companiesTitle}</h2>
                <span className="text-sm text-muted">{fmt(o.listCount, { n: listed.length, total: companies.length })}</span>
              </div>
              <p className="max-w-[75ch] text-sm text-muted">{o.listLead}</p>
              <form action="/owner" role="search" className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="tab" value="customers" />
                {show !== "all" && <input type="hidden" name="show" value={show} />}
                <div className="min-w-0 flex-[1_1_240px]">
                  <label htmlFor="owner-q" className="label">{o.searchLabel}</label>
                  <input id="owner-q" name="q" type="search" defaultValue={q} maxLength={100} className="field" />
                </div>
                <button type="submit" className="btn-secondary">{o.searchButton}</button>
              </form>
              <nav aria-label={o.showLabel} className="flex flex-wrap gap-2">
                {SHOWS.map((key) => (
                  <Link key={key} href={showHref(key)} aria-current={show === key ? "page" : undefined} className={`flex min-h-12 items-center rounded-full border px-4 text-sm font-semibold ${show === key ? "border-transparent bg-brand-soft text-brand-deep" : "border-control bg-card text-ink hover:bg-surface-2"}`}>
                    {words[`show_${key}`]} ({key === "all" ? companies.length : key === "soon" ? soon.length : count(key)})
                  </Link>
                ))}
              </nav>
              {companies.length === 0 ? (
                <p className="text-muted">{o.companiesEmpty}</p>
              ) : listed.length === 0 ? (
                <p className="text-muted">{o.listEmpty}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {listed.map((c) => {
                    const standing = standingOf(c, now);
                    // Ett datum som har gått gör företaget pausat fast läget säger prov eller aktiv.
                    const label = standing === "paused" ? o.status_PAUSED : words[`status_${c.status}`]!;
                    const until = c.activeUntil ? toIso(c.activeUntil) : "";
                    return (
                      <li key={c.id} className="grid items-center gap-x-4 gap-y-1 py-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)_auto]">
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <Link href={`/owner/c/${c.id}`} className="font-semibold underline decoration-line underline-offset-4 hover:decoration-ink">{c.name}</Link>
                            <Chip tone={standing === "active" ? "ok" : standing === "trial" ? "brand" : standing === "paused" ? "warn" : "danger"}>
                              {label}{until && standing === "trial" ? `, ${fmt(o.statusUntilChip, { day: until })}` : until && standing === "active" ? `, ${fmt(o.statusWarnChip, { day: until })}` : until && standing === "paused" && c.status !== "PAUSED" ? `, ${fmt(o.statusPausedSince, { day: until })}` : ""}
                            </Chip>
                          </span>
                          {c.ownerNote && <span className="text-sm break-words">{c.ownerNote.note}</span>}
                        </div>
                        <span className="text-sm text-muted">{packOf(c.pack).name[lang]} · {fmt(o.listPeople, { n: c._count.accounts })}</span>
                        <span className="text-sm text-muted">{fmt(o.listCreated, { date: formatDay(c.createdAt, now, lang) })}</span>
                        <Link href={`/owner/c/${c.id}`} className="btn-secondary justify-self-start md:justify-self-end" aria-label={fmt(o.listOpenFor, { name: c.name })}>{o.listOpen}</Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {erased.length > 0 && (
                <div className="flex flex-col gap-1">
                  <h3 className="font-semibold">{o.erasedTitle}</h3>
                  <ul aria-label={o.erasedTitle} className="flex flex-col gap-0.5 text-sm text-muted">
                    {erased.map((e) => <li key={e.id}>{fmt(o.erasedLine, { name: e.name, created: toIso(e.createdAt), erased: toIso(e.erasedAt), units: e.units, people: e.people })}</li>)}
                  </ul>
                </div>
              )}
              <details className="rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {o.newCompany}</summary>
                <CompanyForm o={o} app={m.app.short} packs={PACKS.map((p) => ({ key: p.key, name: p.name[lang], short: p.short[lang] }))} languages={{ sv: m.settings.langSv, en: m.settings.langEn }} days={INVITE_DAYS} />
              </details>
            </section>
            )}
            {tab === "ops" && (
            <section aria-labelledby="alarms" className="card lg:col-span-2 flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="alarms" className="h2">{a.title}</h2>
                <Chip tone={alarms.length === 0 ? "ok" : "danger"}>{alarms.length === 0 ? a.none : fmt(a.open, { n: alarms.length })}</Chip>
              </div>
              <p className="max-w-[65ch] text-muted">{a.lead}</p>
              <p className="text-sm text-muted">{alarmMailOn() ? a.mailOn : a.mailOff}</p>
              <p className={job === "ok" || job === "never" ? "text-sm text-muted" : "text-sm font-semibold text-danger"}>
                <span className="font-semibold">{a.jobTitle}:</span>{" "}
                {job === "never" ? a.job_never : job === "failed" ? fmt(a.job_failed, { day: formatStamp(run!.lastFailAt!), error: run!.lastError }) : fmt(job === "late" ? a.job_late : a.job_ok, { day: formatStamp(run!.lastOkAt!) })}
              </p>
              {alarms.length > 0 && (
                <>
                  <ul aria-label={a.title} className="flex flex-col divide-y divide-line">
                    {alarms.map((e) => (
                      <li key={e.id} className="flex flex-col gap-1 py-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="id font-semibold break-all">{e.place}</span>
                          <Chip tone="neutral">{(a as Record<string, string>)[`kind_${e.kind}`] ?? e.kind}</Chip>
                          <Chip tone={e.count > 1 ? "warn" : "neutral"}>{e.count === 1 ? a.once : fmt(a.count, { n: e.count })}</Chip>
                          <span className="ml-auto"><ResolveAlarmButton a={a} id={e.id} /></span>
                        </div>
                        <p className="break-words">{e.message}</p>
                        <p className="text-[13px] text-muted">{fmt(a.first, { day: formatStamp(e.firstAt) })} · {fmt(a.last, { day: formatStamp(e.lastAt) })}</p>
                        {e.stack && (
                          <details>
                            <summary className="cursor-pointer text-sm text-brand-text">{a.details}</summary>
                            <pre className="id mt-1 overflow-x-auto rounded-xl bg-surface-2 p-3 text-xs whitespace-pre-wrap">{e.stack}</pre>
                          </details>
                        )}
                      </li>
                    ))}
                  </ul>
                  <div><ResolveAllAlarmsButton a={a} /></div>
                </>
              )}
              <details className="rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {a.testTitle}</summary>
                <div className="flex flex-col items-start gap-3 pb-4">
                  <p className="max-w-[65ch] text-muted">{a.testLead}</p>
                  <TestAlarmButton a={a} />
                </div>
              </details>
            </section>
            )}
            {tab === "ops" && (
            <section aria-labelledby="owner-files" className="card lg:col-span-2 flex flex-col gap-3 p-6">
              <h2 id="owner-files" className="h2">{m.storage.title}</h2>
              <p className="max-w-[65ch] text-muted">{m.storage.lead}</p>
              <ul className="flex flex-col gap-1 text-sm">
                <li>{m.storage[`store_${storageKind() ?? "none"}`]}</li>
                <li>{fmt(m.storage.counts, { n: files.files, deleted: files.deleted })}</li>
                <li>{backupConfigured() ? m.storage.backupOn : m.storage.backupOff}</li>
                <li>{purgeAfterDays() ? fmt(m.storage.purgeDays, { n: purgeAfterDays()! }) : m.storage.purgeOff}</li>
              </ul>
              <p className="text-sm">{photosLeft ? fmt(m.storage.photosLeft, { n: photosLeft }) : m.storage.photosNone}</p>
              {photosLeft > 0 && storageKind() && <VerifyFilesButton label={m.storage.movePhotos} move />}
              <p className="text-sm text-muted">{m.storage.verifyLead}</p>
              <VerifyFilesButton label={m.storage.verify} />
            </section>
            )}
            {tab === "settings" && (
            <section aria-labelledby="owner-provider" className="card flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="owner-provider" className="h2">{o.providerTitle}</h2>
                <Chip tone={provider.legalOn ? "ok" : "warn"}>{provider.legalOn ? t.statusOn : m.legal.draft.split(".")[0]}</Chip>
              </div>
              <p className="max-w-[65ch] text-muted">{o.providerLead}</p>
              <ProviderForm o={o} provider={provider} />
              <p className="text-sm text-muted">{o.providerLinks} <Link href="/privacy" className="font-semibold text-brand-text underline">{m.legal.privacy}</Link> · <Link href="/terms" className="font-semibold text-brand-text underline">{m.legal.terms}</Link></p>
            </section>
            )}
            {tab === "settings" && (
            <section aria-labelledby="owner-self-step" className="card flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="owner-self-step" className="h2">{t.ownerSelfTitle}</h2>
                <Chip tone={stepSince ? "ok" : "neutral"}>{stepSince ? t.statusOn : t.statusOff}</Chip>
              </div>
              <p className="max-w-[65ch] text-muted">{t.ownerSelfLead}</p>
              {stepSince && <p className="text-sm text-muted">{fmt(t.onSince, { day: toIso(stepSince) })}</p>}
              {twoStepAvailable() ? <OwnerTwoStepPanel t={t} on={!!stepSince} left={stepLeft} total={BACKUP_CODES} pending={stepPending} /> : <p role="status" className="font-semibold">{t.notAvailable}</p>}
            </section>
            )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
