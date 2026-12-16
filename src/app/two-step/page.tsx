import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { Chip } from "@/components/app/chip";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { getSessionUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { toIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { BACKUP_CODES, grouped, otpauthUrl } from "@/core/totp";
import { codesLeft, pendingSecret, twoStepAvailable } from "@/core/two-step";
import { TwoStepPanel } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.twoStep.title };
}

/**
 * Tvåstegsinloggning (docs/sakerhet.md): slå på, reservkoder och stäng av. Sidan ligger utanför appens vanliga
 * sidor, eftersom den som måste slå på tvåstegsinloggning skickas hit och inte kommer åt något annat.
 */
export default async function TwoStepPage({ searchParams }: { searchParams: Promise<{ used?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { m } = await getT();
  const t = m.twoStep;
  const blocked = user.readLinkUntil !== null ? t.viaLink : user.isDemo ? t.demo : !twoStepAvailable() ? t.notAvailable : null;
  const account = await prisma.account.findUniqueOrThrow({ where: { id: user.accountId }, select: { twoStepAt: true, company: { select: { requireTwoStep: true } } } });
  // Företaget kräver det av den här personen: den som stänger av får slå på det igen direkt.
  const required = account.company.requireTwoStep && isAdmin(user.role);
  const on = account.twoStepAt !== null;
  const secret = blocked || on ? null : await pendingSecret(user.accountId);
  const pending = secret ? { svg: await QRCode.toString(otpauthUrl(m.app.short, user.email, secret), { type: "svg", margin: 1, errorCorrectionLevel: "M" }), key: grouped(secret) } : null;
  const left = on ? await codesLeft(user.accountId) : 0;
  const devices = on ? await prisma.trustedDevice.count({ where: { accountId: user.accountId, expiresAt: { gt: new Date() } } }) : 0;
  const used = (await searchParams).used === "1";
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div className="no-print"><Deco /></div>
      <main className="relative mx-auto flex min-h-screen max-w-xl flex-col gap-6 px-5 py-8">
        <div className="no-print flex items-center justify-between gap-4">
          <Link href="/"><Logo name={m.app.short} /></Link>
          {user.mustTwoStep ? (
            <form action="/logout" method="post"><button type="submit" className="btn-text">{t.logout}</button></form>
          ) : (
            <Link href="/settings" className="btn-text">{t.back}</Link>
          )}
        </div>
        <div className="no-print flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="h1">{t.title}</h1>
            {!blocked && <Chip tone={on ? "ok" : "neutral"}>{on ? t.statusOn : t.statusOff}</Chip>}
          </div>
          <p className="max-w-[65ch] text-muted">{t.lead}</p>
          {on && <p className="text-muted">{fmt(t.onSince, { day: toIso(account.twoStepAt!) })}</p>}
          {user.mustTwoStep && <p role="status" className="font-semibold">{fmt(t.mustLead, { company: user.companyName })}</p>}
          {used && on && <p role="status" className="font-semibold text-warn">{t.usedBackup}</p>}
        </div>
        {blocked ? (
          <p role="status" className="card p-6 font-semibold">{blocked}</p>
        ) : (
          <TwoStepPanel t={t} on={on} left={left} total={BACKUP_CODES} devices={devices} pending={pending} must={required} company={user.companyName} next={used ? "/overview" : "/two-step"} />
        )}
      </main>
    </div>
  );
}
