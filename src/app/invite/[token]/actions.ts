"use server";

import { redirect } from "next/navigation";
import { audited } from "@/core/audit";
import { startSession } from "@/core/auth";
import { prisma } from "@/core/db";
import { clearFailures } from "@/core/login-limit";
import { forgetDevices, startLoginStep } from "@/core/two-step";
import { fmt, langOf, MESSAGES } from "@/core/i18n";
import { publicLang } from "@/core/i18n/server";
import { findInvitation } from "@/core/invitations";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/core/password";
import { withUnit } from "@/core/scope";

export async function acceptInvitation(token: string, _prev: string | null, form: FormData): Promise<string | null> {
  const inv = await findInvitation(token);
  // Svaret kommer på företagets språk, eller på det som valdes på startsidan när länken inte gäller.
  const m = MESSAGES[inv ? langOf(inv.unit.company.language) : await publicLang()].invite;
  if (!inv) return m.expired;
  const password = String(form.get("password") ?? "");
  const again = String(form.get("again") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return fmt(m.tooShort, { n: MIN_PASSWORD_LENGTH });
  if (password !== again) return m.mismatch;
  const passwordHash = await hashPassword(password);
  // Personen själv står som den som valde lösenordet.
  const actor = { id: inv.user.id, name: inv.user.name, email: inv.user.account.email };
  await withUnit(inv.unitId, () =>
    audited(actor, async (db) => {
      await db.account.update({ where: { id: inv.user.accountId }, data: { passwordHash } });
      await db.invitation.deleteMany({ where: { userId: inv.userId } });
    }),
  );
  // Ett nytt lösenord (docs/kunder.md): alla gamla inloggningar loggas ut, och webbläsare som slapp frågan om
  // kod glöms. Sessioner och betrodda enheter är gemensamma tabeller, utanför enheten.
  if (inv.reset) {
    await prisma.session.deleteMany({ where: { user: { accountId: inv.user.accountId } } });
    await forgetDevices(inv.user.accountId);
    await clearFailures(inv.user.account.email);
  }
  // Länken tar aldrig någon förbi tvåstegsinloggningen: har personen den påslagen återstår koden.
  if (inv.user.account.twoStepAt) {
    await startLoginStep(inv.user.accountId);
    redirect("/login/code");
  }
  await startSession(inv.userId);
  redirect("/overview");
}
