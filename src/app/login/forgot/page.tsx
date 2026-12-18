import type { Metadata } from "next";
import Link from "next/link";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { getT } from "@/core/i18n/server";
import { ForgotForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.forgot.title };
}

/** Glömt lösenord: skriv din e-post och få en länk för ett nytt lösenord (docs/kunder.md). Utan inloggning. */
export default async function ForgotPage() {
  const { m } = await getT();
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className="relative mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-5 py-8">
        <Link href="/"><Logo name={m.app.short} /></Link>
        <ForgotForm m={m.forgot} />
        <Link href="/login" className="btn-text justify-center">{m.forgot.back}</Link>
      </main>
    </div>
  );
}
