"use client";

import { ErrorScreen } from "@/components/app/error-screen";

/** När en sida går sönder: en vänlig sida i stället för en tom, och felet går till larmen (docs/sakerhet.md). */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} />;
}
