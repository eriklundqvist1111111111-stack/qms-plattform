import { getProvider } from "@/core/provider";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Chip } from "@/components/app/chip";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { jobState } from "@/core/alarm-rules";
import { standingOf } from "@/core/company-status";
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
import { AddForm, CompanyForm, KeyForm, LockButton, RequestActions, ResetTwoStepForm, ResolveAlarmButton, ResolveAllAlarmsButton, TestAlarmButton, OwnerCodeForm, OwnerTwoStepPanel, CompanyStatusForm, EraseCompanyForm, OwnerPasswordForm, ProviderForm } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.owner.title, robots: { index: false } };
}

/** Ägarsidan (docs/demo.md): anmälningarna till demon, och företagen. Öppnas med nyckeln i OWNER_KEY. */
export default async function OwnerPage() {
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
  const companies = open ? await listCompanies() : [];
  const erased = open ? await erasedCompanies() : [];
  const a = m.alarms;
  const alarms = open ? await openErrors() : [];
  const provider = await getProvider();
  const run = open ? await jobRun(DAILY_JOB) : null;
  const job = jobState(run, now);
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className={`relative mx-auto flex min-h-screen flex-col gap-6 px-5 py-8 ${open ? "max-w-3xl" : "max-w-sm justify-center"}`}>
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
            <section aria-labelledby="companies" className="card flex flex-col gap-3 p-6">
              <h2 id="companies" className="h2">{o.companiesTitle}</h2>
              {companies.length === 0 ? (
                <p className="text-muted">{o.companiesEmpty}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {companies.map((c) => {
                    const standing = standingOf(c, now);
                    const words = o as Record<string, string>;
                    // Ett datum som har gått gör företaget pausat fast läget säger prov eller aktiv.
                    const label = standing === "paused" ? o.status_PAUSED : words[`status_${c.status}`]!;
                    const until = c.activeUntil ? toIso(c.activeUntil) : "";
                    return (
                      <li key={c.id} className="flex flex-col gap-1 py-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-semibold">{c.name}</span>
                          <Chip tone={standing === "active" ? "ok" : standing === "trial" ? "brand" : standing === "paused" ? "warn" : "danger"}>
                            {label}{until && standing === "trial" ? `, ${fmt(o.statusUntilChip, { day: until })}` : until && standing === "active" ? `, ${fmt(o.statusWarnChip, { day: until })}` : until && standing === "paused" && c.status !== "PAUSED" ? `, ${fmt(o.statusPausedSince, { day: until })}` : ""}
                          </Chip>
                        </div>
                        <span className="text-[13px] text-muted">{fmt(o.companyMeta, { pack: packOf(c.pack).name[lang], date: formatDay(c.createdAt, now, lang), n: c._count.accounts })}</span>
                        {c.ownerNote && <span className="text-sm">{c.ownerNote.note}</span>}
                        <div><a href={`/owner/export?company=${c.id}`} className="btn-text text-sm">{m.exportAll.ownerLink}</a></div>
                        <details className="rounded-2xl bg-surface-2 px-4">
                          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {o.statusChange}</summary>
                          <CompanyStatusForm o={o} id={c.id} status={c.status} until={until} note={c.ownerNote?.note ?? ""} />
                        </details>
                        {c.status === "CLOSED" && (
                          <details className="rounded-2xl bg-surface-2 px-4">
                            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-danger">+ {o.eraseTitle}</summary>
                            <EraseCompanyForm o={o} id={c.id} />
                          </details>
                        )}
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
            <section aria-labelledby="alarms" className="card flex flex-col gap-3 p-6">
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
            <section aria-labelledby="owner-provider" className="card flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="owner-provider" className="h2">{o.providerTitle}</h2>
                <Chip tone={provider.legalOn ? "ok" : "warn"}>{provider.legalOn ? t.statusOn : m.legal.draft.split(".")[0]}</Chip>
              </div>
              <p className="max-w-[65ch] text-muted">{o.providerLead}</p>
              <ProviderForm o={o} provider={provider} />
              <p className="text-sm text-muted">{o.providerLinks} <Link href="/privacy" className="font-semibold text-brand-text underline">{m.legal.privacy}</Link> · <Link href="/terms" className="font-semibold text-brand-text underline">{m.legal.terms}</Link></p>
            </section>
            <section aria-labelledby="owner-self-step" className="card flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="owner-self-step" className="h2">{t.ownerSelfTitle}</h2>
                <Chip tone={stepSince ? "ok" : "neutral"}>{stepSince ? t.statusOn : t.statusOff}</Chip>
              </div>
              <p className="max-w-[65ch] text-muted">{t.ownerSelfLead}</p>
              {stepSince && <p className="text-sm text-muted">{fmt(t.onSince, { day: toIso(stepSince) })}</p>}
              {twoStepAvailable() ? <OwnerTwoStepPanel t={t} on={!!stepSince} left={stepLeft} total={BACKUP_CODES} pending={stepPending} /> : <p role="status" className="font-semibold">{t.notAvailable}</p>}
            </section>
            <section aria-labelledby="owner-password" className="card flex flex-col gap-3 p-6">
              <h2 id="owner-password" className="h2">{m.twoStep.ownerPasswordTitle}</h2>
              <p className="max-w-[65ch] text-muted">{m.twoStep.ownerPasswordLead}</p>
              <OwnerPasswordForm t={m.twoStep} />
            </section>
            <section aria-labelledby="owner-two-step" className="card flex flex-col gap-3 p-6">
              <h2 id="owner-two-step" className="h2">{m.twoStep.ownerTitle}</h2>
              <p className="max-w-[65ch] text-muted">{m.twoStep.ownerLead}</p>
              <ResetTwoStepForm t={m.twoStep} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
