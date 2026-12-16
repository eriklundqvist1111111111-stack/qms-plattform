import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";

// Reglerna för vad sidan får köra (docs/sakerhet.md): varje sida har dem, inget som appen behöver stoppas,
// och ett skript som inte bär förfrågans nyckel körs inte.

const PAGES = ["/overview", "/plan", "/reports", "/reports/new", "/checks", "/risks", "/workenv", "/fire", "/crisis", "/competence", "/suppliers", "/equipment",
  "/compliance", "/documents", "/documents/new", "/documents/settings", "/year", "/settings", "/settings/modules", "/settings/places", "/settings/access", "/log", "/guide"];

test("reglerna för skript: finns på varje sida, och inget som appen behöver stoppas", async ({ page }) => {
  const stopped: string[] = [];
  page.on("console", (msg) => { if (/Content Security Policy|Content-Security-Policy/i.test(msg.text())) stopped.push(`${page.url()}: ${msg.text().slice(0, 300)}`); });

  // Startsidan och inloggningen, utan att vara inloggad.
  const first = await page.goto("/");
  const csp = first!.headers()["content-security-policy"]!;
  expect(csp).toMatch(/script-src 'self' 'nonce-[\w+/=-]{20,}' 'strict-dynamic';/);
  expect(csp).not.toContain("unsafe-eval");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("form-action 'self'");
  // Nyckeln är ny för varje förfrågan.
  const again = await page.goto("/login");
  expect(again!.headers()["content-security-policy"]).not.toBe(csp);

  await openDemo(page);
  for (const path of PAGES) {
    const res = await page.goto(path);
    expect(res!.headers()["content-security-policy"], path).toContain("script-src 'self' 'nonce-");
    await expect(page.getByRole("heading", { level: 1 }).first(), path).toBeVisible();
  }
  // En plats QR-sida och skylten med QR-koden (en inbäddad bild).
  await page.goto("/settings/places");
  await page.getByRole("link", { name: /Skylt|QR/ }).first().click();
  await expect(page.locator("svg").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(stopped).toEqual([]);

  // Skript som någon lyckas smyga in i sidans text körs inte, och webbläsaren säger ifrån.
  await page.goto("/overview");
  await page.evaluate(() => new Promise<void>((done) => {
    const box = document.createElement("div");
    box.innerHTML = '<img src="/finns-inte.png" onerror="window.__smugglat = true">';
    box.querySelector("img")!.addEventListener("error", () => setTimeout(done, 50));
    document.body.appendChild(box);
  }));
  expect(await page.evaluate(() => (window as unknown as { __smugglat?: boolean }).__smugglat)).toBeUndefined();
  expect(stopped.length).toBeGreaterThan(0);
});
