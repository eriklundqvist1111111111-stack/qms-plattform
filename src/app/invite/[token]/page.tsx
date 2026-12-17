import type { Metadata } from "next";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { fmt, langOf, MESSAGES } from "@/core/i18n";
import { publicLang } from "@/core/i18n/server";
import { findInvitation } from "@/core/invitations";
import { MIN_PASSWORD_LENGTH } from "@/core/password";
import { themeOf, themeStyle } from "@/core/theme";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await findInvitation(token);
  // Inbjudan visas på företagets språk.
  const all = MESSAGES[inv ? langOf(inv.unit.company.language) : await publicLang()];
  const m = all.invite;
  // ... och i företagets eget utseende.
  const theme = inv ? themeOf(inv.unit.company.theme) : null;
  return (
    <div style={themeStyle(theme)} className="relative min-h-screen overflow-x-clip bg-surface font-sans text-ink">
      <Deco />
      <main className="relative mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-5 py-8">
      <Logo name={all.app.short} />
      {inv ? (
        <div className="glass flex flex-col gap-4 rounded-[32px] p-6">
          <h1 className="h1">{inv.reset ? m.resetTitle : fmt(m.welcome, { name: inv.user.name })}</h1>
          <p className="text-muted">{fmt(inv.reset ? m.resetLead : m.lead, { unit: inv.unit.name, email: inv.user.account.email })}</p>
          <InviteForm token={token} labels={{ password: fmt(m.password, { n: MIN_PASSWORD_LENGTH }), again: m.again, submit: m.submit }} />
        </div>
      ) : (
        <div className="glass flex flex-col gap-3 rounded-[32px] p-6">
          <h1 className="h1">{m.goneTitle}</h1>
          <p className="text-muted">{m.goneText}</p>
        </div>
      )}
      </main>
    </div>
  );
}
