import Link from "next/link";
import { getT } from "@/core/i18n/server";

/** Fel adress, eller en modul som inte är påslagen. */
export default async function NotFound() {
  const { m } = await getT();
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 px-6 py-10">
      <h1 className="h1">{m.notFound.title}</h1>
      <p className="text-muted">{m.notFound.text}</p>
      <Link href="/overview" className="btn-secondary self-start">{m.notFound.home}</Link>
    </main>
  );
}
