import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-6 py-8">
      <Link href="/"><Logo name={m.app.name} /></Link>
      <LoginForm m={m.login} />
      <a href="/demo" className="btn-text justify-center">{m.login.openDemo}</a>
    </main>
  );
}
