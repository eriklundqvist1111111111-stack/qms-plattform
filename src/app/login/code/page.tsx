import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { pendingLogin, TRUST_DAYS } from "@/core/two-step";
import { CodeForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.login.codeTitle };
}

/** Inloggningens andra steg (docs/sakerhet.md): koden från appen. Bara för den som just har skrivit rätt lösenord. */
export default async function LoginCodePage() {
  if (await getSessionUser()) redirect("/overview");
  const pending = await pendingLogin();
  if (!pending) redirect("/login");
  const { m } = await getT();
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className="relative mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-5 py-8">
        <Link href="/"><Logo name={m.app.short} /></Link>
        <CodeForm m={m.login} email={pending.email} days={TRUST_DAYS} />
      </main>
    </div>
  );
}
