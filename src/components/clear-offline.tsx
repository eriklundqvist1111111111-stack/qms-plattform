"use client";

import { useEffect } from "react";

/**
 * Tar bort det som en modul har sparat i mobilen för att gå att öppna utan täckning (t.ex. krisplanen): alla
 * kopior vars namn börjar på "qms-page-", och det som sparar dem. Ligger på inloggningssidan och startsidan,
 * dit man kommer när man loggar ut eller när inloggningen har gått ut. Grunden vet inte vilka moduler det gäller.
 */
export function ClearOfflineCopies() {
  useEffect(() => {
    if (typeof caches !== "undefined") {
      caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("qms-page-")).map((k) => caches.delete(k)))).catch(() => null);
    }
    navigator.serviceWorker?.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => null);
  }, []);
  return null;
}
