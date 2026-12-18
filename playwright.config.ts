import { defineConfig, devices } from "@playwright/test";

// Kör mot en byggd app på port 3000 (scripts/e2e-local.sh startar den). Dator och mobil.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  // I molnmiljön finns en färdig Chromium (PW_CHROMIUM), annars används Playwrights egen.
  use: { launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}, baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "off", locale: "sv-SE", timezoneId: "Europe/Stockholm" },
  projects: [
    { name: "dator", use: { ...devices["Desktop Chrome"] } },
    // På mobilen är menyn hopfälld bakom en knapp. Testerna klickar i menyn på nästan varje sida, så här står
    // den utfälld (kakan qms_menu, src/components/app/sidebar.tsx). Knappen har ett eget test i e2e/menu.spec.ts.
    { name: "mobil", use: { ...devices["Pixel 7"], storageState: { cookies: [{ name: "qms_menu", value: "open", domain: new URL(process.env.BASE_URL ?? "http://localhost:3000").hostname, path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" }], origins: [] } } },
  ],
});
