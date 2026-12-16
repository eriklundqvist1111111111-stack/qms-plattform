"use client";

import { ErrorScreen } from "@/components/app/error-screen";
import "./globals.css";

/** När själva ramen runt sidorna går sönder. Samma vänliga sida, med en egen ram (docs/sakerhet.md). */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="sv">
      <body>
        <ErrorScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
