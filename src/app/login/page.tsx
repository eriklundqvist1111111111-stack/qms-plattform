import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Deco } from "@/components/app/deco";
import { ClearOfflineCopies } from "@/components/clear-offline";
import { Logo } from "@/components/logo";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { LoginForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.login.title };
}

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/overview");
  const { m } = await getT();
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <ClearOfflineCopies />
      <main className="relative mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-5 py-8">
        <Link href="/"><Logo name={m.app.short} /></Link>
        <LoginForm m={m.login} />
        <Link href="/login/forgot" className="btn-text justify-center">{m.forgot.link}</Link>
        <Link href="/#demo" className="btn-text justify-center">{m.login.wantDemo}</Link>
        <p className="flex justify-center gap-x-6 text-sm">
          <Link href="/privacy" className="text-muted underline">{m.legal.privacy}</Link>
          <Link href="/terms" className="text-muted underline">{m.legal.terms}</Link>
        </p>
      </main>
    </div>
  );
}
