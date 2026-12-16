"use client";

import { useEffect } from "react";

// Felsidan kan inte hämta appens texter från servern (det är kanske servern som har gått sönder), så de få
// texterna står här, på sidans språk.
const TEXT = {
  sv: { title: "Något gick fel", text: "Det är inte ditt fel. Vi har fått besked om felet och tittar på det. Försök igen om en stund.", retry: "Försök igen", home: "Till översikten" },
  en: { title: "Something went wrong", text: "It is not your fault. We have been told about the error and are looking into it. Try again in a moment.", retry: "Try again", home: "To the overview" },
};

/**
 * Det användaren ser när något går sönder (docs/sakerhet.md). Fel från servern är redan sparade till larmen
 * (de har ett nummer, `digest`). Fel som hände i webbläsaren skickas dit härifrån.
 */
export function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const digest = typeof error === "object" && error !== null && "digest" in error ? (error as { digest?: unknown }).digest : undefined;
    if (digest) return;
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    fetch("/api/errors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: message.slice(0, 600), place: window.location.pathname, stack: stack?.slice(0, 2500) }), keepalive: true }).catch(() => null);
  }, [error]);
  const lang = typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "sv";
  const t = TEXT[lang];
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 px-6 py-10">
      <h1 className="h1">{t.title}</h1>
      <p role="alert" className="text-muted">{t.text}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className="btn-primary">{t.retry}</button>
        <a href="/overview" className="btn-secondary">{t.home}</a>
      </div>
    </main>
  );
}
