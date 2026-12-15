import type { Metadata } from "next";
import { MESSAGES } from "@/core/i18n";
import { publicLang } from "@/core/i18n/server";

export const metadata: Metadata = { robots: { index: false } };

/** En läslänk som inte gäller längre. */
export default async function ReadLinkGonePage() {
  const m = MESSAGES[await publicLang()].readLinks;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 px-6 py-10">
      <h1 className="h1">{m.expiredTitle}</h1>
      <p className="text-muted">{m.expiredText}</p>
    </main>
  );
}
