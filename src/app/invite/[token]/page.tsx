import type { Metadata } from "next";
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
  // ... och i företagets färger.
  const theme = inv ? themeOf(inv.unit.company.brandColor, inv.unit.company.navColor) : null;
  return (
    <main style={themeStyle(theme)} className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-6 py-8">
      <Logo name={all.app.name} />
      {inv ? (
        <div className="card flex flex-col gap-4 p-6">
          <h1 className="h1">{fmt(m.welcome, { name: inv.user.name })}</h1>
          <p className="text-muted">{fmt(m.lead, { unit: inv.unit.name, email: inv.user.account.email })}</p>
          <InviteForm token={token} labels={{ password: fmt(m.password, { n: MIN_PASSWORD_LENGTH }), again: m.again, submit: m.submit }} />
        </div>
      ) : (
        <div className="card flex flex-col gap-3 p-6">
          <h1 className="h1">{m.goneTitle}</h1>
          <p className="text-muted">{m.goneText}</p>
        </div>
      )}
    </main>
  );
}
