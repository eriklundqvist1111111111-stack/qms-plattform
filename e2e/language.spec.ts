import { expect, test } from "@playwright/test";
import { nav, openDemo } from "./helpers";

test("startsidan på engelska och tillbaka", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Quality and work environment in order, at the size you need" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("link", { name: "Log in" }).click();
  await page.getByLabel("E-mail").fill("nobody@test.invalid");
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Wrong e-mail or password.");
  await page.goto("/");
  await page.getByRole("link", { name: "Svenska" }).click();
  await expect(page.getByRole("link", { name: "Prova demon" })).toBeVisible();
});

test("företagets språk gäller hela appen", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings");
  await page.getByLabel("Språk i appen").selectOption({ label: "English" });
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  try {
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByText("Logged in as Anna Ek (Manager).")).toBeVisible();
    await nav(page, "Menu").getByRole("link", { name: "Overview" }).click();
    const todo = page.getByRole("region", { name: "Do this first" }).getByRole("listitem");
    await expect(todo.first()).toContainText("Urgent");
    await expect(todo.first()).toContainText("Overdue, was due");
    await nav(page, "Menu").getByRole("link", { name: "Action plan" }).click();
    await expect(page.getByRole("link", { name: /^Overdue \(1\)$/ })).toBeVisible();
    await nav(page, "Menu").getByRole("link", { name: "Example" }).click();
    await expect(page.getByRole("heading", { name: "Example module", level: 1 })).toBeVisible();
    await page.goto("/log");
    await expect(page.getByText("Changed the company settings").first()).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem").first()).toContainText("Language");
  } finally {
    // Tillbaka till svenska, så att de andra testerna börjar likadant.
    await page.goto("/settings");
    await page.getByLabel(/Language in the app|Språk i appen/).selectOption({ label: "Svenska" });
    await page.getByRole("button", { name: /^(Save|Spara)$/ }).click();
    await expect(page.getByRole("heading", { name: "Inställningar", level: 1 })).toBeVisible();
  }
});
