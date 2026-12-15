import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { EXPIRY_TONE, expiryChip, expiryText } from "@/core/expiry";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { linkedTo } from "@/modules/hook-registry";
import { suppliersContent } from "@/modules/suppliers/content-for";
import { messages } from "@/modules/suppliers/messages";
import { countLinked, reviewSourceKey, verdictLabel, verdictTone } from "@/modules/suppliers/rules";
import { loadSuppliers, loadUsers, reviewActions, warnDaysFor } from "@/modules/suppliers/store";
import { ActiveButton, CertForm, RemoveCertButton, ReviewForm, SupplierForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En leverantör: uppgifterna, intyg och avtal, bedömningarna och det andra moduler har om den. */
export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("suppliers");
  const { id } = await params;
  const { lang, m: t } = await getT();
  const m = messages[lang];
  const now = new Date();
  const today = todayIso(now);
  const admin = isAdmin(user.role);
  const write = canWrite(user.role);
  const content = suppliersContent(user.pack);
  const { data, users, actions, linked } = await withUnit(user.unitId, async () => ({
    data: await loadSuppliers(await warnDaysFor(user.unitId)),
    users: admin ? await loadUsers() : [],
    actions: await reviewActions(),
    linked: await linkedTo(user, "suppliers", lang),
  }));
  const supplier = data.suppliers.find((s) => s.id === id);
  if (!supplier) notFound();
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const review = supplier.review;
  const contact = [supplier.contact, supplier.phone, supplier.email].filter(Boolean);
  const about = linked.map((l) => ({ ...l, rows: l.rows.filter((r) => r.subjectId === supplier.id) }));
  const taken = new Set(supplier.certs.map((c) => c.name.toLowerCase()));

  return (
    <>
      <Hero eyebrow={m.title} title={supplier.name} summary={supplier.supplies || m.noSupplies}>
        <Link href="/suppliers" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {!supplier.active && (
        <section className="bg-soft-card flex flex-col gap-3 rounded-2xl p-6">
          <p><Chip tone="neutral">{m.inactive}</Chip></p>
          <p className="text-sm">{m.inactiveHelp}</p>
          {admin && <ActiveButton id={supplier.id} active label={m.setActive} />}
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="supplier-details-title" className="card flex min-w-0 flex-col gap-3 p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id="supplier-details-title" className="h2">{m.details}</h2>
            {supplier.critical && <Chip tone="info">{m.criticalChip}</Chip>}
          </div>
          {contact.length > 0 && <p className="break-words">{contact.join(" · ")}</p>}
          {supplier.owner && <p className="text-sm text-muted">{fmt(m.ownerLine, { name: supplier.owner.name })}</p>}
          {supplier.note && <p className="text-sm whitespace-pre-line">{supplier.note}</p>}
          {supplier.critical && <p className="text-sm text-muted">{m.criticalHelp}</p>}
          {admin && supplier.active && (
            <>
              <Fold small summary={m.edit}>
                <SupplierForm m={m} users={users} supplier={{ id: supplier.id, name: supplier.name, supplies: supplier.supplies, contact: supplier.contact, phone: supplier.phone, email: supplier.email, note: supplier.note, critical: supplier.critical, ownerId: supplier.ownerId ?? "" }} />
              </Fold>
              <ActiveButton id={supplier.id} active={false} label={m.setInactive} />
              <p className="text-[13px] text-muted">{m.inactiveHelp}</p>
            </>
          )}
        </section>

        <section aria-labelledby="supplier-certs-title" className="card flex min-w-0 flex-col gap-3 p-6">
          <h2 id="supplier-certs-title" className="h2">{m.certsTitle}</h2>
          <p className="text-sm text-muted">{m.certsLead}</p>
          {supplier.certs.length === 0 ? (
            <p className="text-muted">{m.certsNone}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {supplier.certs.map((c) => (
                <li key={c.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <b className="min-w-0 font-semibold">{c.name}</b>
                    <Chip tone={EXPIRY_TONE[c.status.kind]}>{expiryChip(c.status, t.expiry)}</Chip>
                  </div>
                  <p className="text-sm">{expiryText(c.status, c.expiresIso ? day(c.expiresIso) : "", t.expiry)}.</p>
                  {c.location && <p className="text-sm break-words text-muted">{fmt(m.locationLine, { where: c.location })}</p>}
                  {write && supplier.active && (
                    <Fold small summary={m.changeCert}>
                      <CertForm m={m} supplierId={supplier.id} cert={{ id: c.id, name: c.name, expiresAt: c.expiresIso ?? "", location: c.location }} />
                      {admin && <RemoveCertButton m={m} id={c.id} />}
                    </Fold>
                  )}
                </li>
              ))}
            </ul>
          )}
          {write && supplier.active && (
            <Fold small summary={`+ ${m.newCert}`}>
              <CertForm m={m} supplierId={supplier.id} suggestions={content.certs.map((c) => c.name[lang]).filter((name) => !taken.has(name.toLowerCase()))} />
            </Fold>
          )}
        </section>
      </div>

      <section aria-labelledby="supplier-reviews-title" className="card flex flex-col gap-3 p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 id="supplier-reviews-title" className="h2">{m.reviewsTitle}</h2>
          {review.due === "late" ? <Chip tone="danger">{m.reviewLate}</Chip> : review.verdict ? <Chip tone={verdictTone(review.verdict)}>{verdictLabel(review.verdict, m)}</Chip> : <Chip tone={review.due === "never" ? "warn" : "neutral"}>{m.notReviewed}</Chip>}
        </div>
        <p className="text-sm text-muted">{m.reviewsLead}</p>
        {review.due === "never" && <p>{m.neverLine}</p>}
        {review.next && <p>{fmt(review.due === "late" ? m.nextReviewLate : m.nextReviewLine, { day: day(review.next) })}</p>}
        {write && supplier.active && (
          <Fold small summary={`+ ${m.newReview}`}>
            <ReviewForm
              m={m}
              supplierId={supplier.id}
              points={content.review.map((p) => ({ key: p.key, label: p.label[lang] }))}
              today={today}
              hint={about.map((l) => (l.words ? fmt(l.words.hint, { n: countLinked(l.rows, today).year, open: countLinked(l.rows, today).openYear }) : fmt(m.linkedHint, { title: l.title, n: countLinked(l.rows, today).year })))}
            />
          </Fold>
        )}
        {supplier.reviews.length === 0 ? (
          <p className="text-muted">{m.reviewsNone}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {supplier.reviews.map((r) => {
              const action = actions.get(reviewSourceKey(r.id));
              return (
                <li key={r.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <b className="font-semibold">{day(toIso(r.reviewedAt))}</b>
                    <Chip tone={verdictTone(r.verdict)}>{verdictLabel(r.verdict, m)}</Chip>
                  </div>
                  <ul className="flex flex-col gap-1 text-sm">
                    {content.review.map((p) => {
                      const ok = r.checks.includes(p.key);
                      return (
                        <li key={p.key} className="flex flex-wrap items-center gap-2">
                          <Chip tone={ok ? "ok" : "warn"}>{ok ? m.works : m.notWorks}</Chip>
                          <span className="min-w-0 flex-1 basis-48">{p.label[lang]}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {r.comment && <p className="text-sm whitespace-pre-line">{r.comment}</p>}
                  {action && <Link href={`/plan#a-${action.id}`} className="self-start text-sm font-semibold text-brand-text underline">{fmt(m.becameAction, { title: action.title })}</Link>}
                  <p className="text-[13px] text-muted">{fmt(m.reviewBy, { name: r.doneByName || m.someone })}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Det andra påslagna moduler har om leverantören, t.ex. avvikelserna. Är ingen på finns delen inte. */}
      {about.map((l) => (
        <section key={l.key} aria-labelledby={`supplier-${l.key}-title`} className="card flex flex-col gap-3 p-6">
          <h2 id={`supplier-${l.key}-title`} className="h2">{l.title}</h2>
          {l.rows.length === 0 ? (
            <p className="text-muted">{l.empty}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {l.rows.slice(0, 20).map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={r.href} className="flex min-h-12 items-center font-semibold text-brand-text underline">{r.title}</Link>
                    <Chip tone={r.open ? (l.words ? "warn" : "brand") : "ok"}>{r.open ? (l.words?.open ?? m.linkedOpenChip) : (l.words?.closed ?? m.linkedClosedChip)}</Chip>
                    <span className="text-sm text-muted">{day(r.day)}</span>
                  </div>
                  <p className="text-sm">{r.detail}</p>
                </li>
              ))}
            </ul>
          )}
          {write && supplier.active && <Link href={l.add.href(supplier.id)} className="btn-secondary self-start">{l.add.label}</Link>}
        </section>
      ))}
    </>
  );
}
