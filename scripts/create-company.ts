// Nytt företag med en första enhet, sitt branschpaket och en ansvarig. Skriver ut en länk där den ansvariga
// väljer sitt lösenord. Samma sak går att göra på ägarsidan (/owner).
//
//   npx tsx scripts/create-company.ts --company "Lindens Mekaniska AB" --name "Kim Ek" --email kim@example.se
//     [--pack general|documents] [--unit "Verkstaden"] [--language en] [--brand "#06777b" [--from "#06777b" --to "#2e5f8f" --accent "#fbb045" --font poppins]] [--url https://...]
import { parseArgs } from "node:util";
import { DEFAULT_COLORS, themeOf } from "../src/core/theme";
import { PACKS } from "../src/packs/registry";
import { setUpCompany } from "../src/packs/setup";

const { values } = parseArgs({
  options: { company: { type: "string" }, unit: { type: "string" }, name: { type: "string" }, email: { type: "string" }, pack: { type: "string" }, language: { type: "string" }, brand: { type: "string" }, from: { type: "string" }, to: { type: "string" }, accent: { type: "string" }, font: { type: "string" }, url: { type: "string" } },
});
const packs = PACKS.map((p) => p.key).join("|");
if (!values.company || !values.name || !values.email) {
  console.error(`Använd: --company "Företagets namn" --name "Namn" --email e-post [--pack ${packs}] [--unit "Enhetens namn"] [--language sv|en] [--brand "#rrggbb" [--from --to --accent "#rrggbb"] [--font space|poppins]] [--url appens adress]`);
  process.exit(1);
}
if (values.pack && !PACKS.some((p) => p.key === values.pack)) {
  console.error(`Paketet finns inte. Välj ett av: ${packs}.`);
  process.exit(1);
}
// Företagets eget utseende (docs/utseende.md): huvudfärgen räcker, resten får förval. Toningen blir då jämn.
const theme = values.brand ? themeOf({ brand: values.brand, from: values.from ?? values.brand, to: values.to ?? values.brand, accent: values.accent ?? DEFAULT_COLORS.accent, font: values.font ?? DEFAULT_COLORS.font }) : null;
if (values.brand && !theme) {
  console.error("Utseendet går inte att använda. Färgerna skrivs som #rrggbb, och huvudfärgen och toningen måste vara så mörka att vit text går att läsa på dem.");
  process.exit(1);
}
const base = (values.url ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

const made = await setUpCompany({ company: values.company, unit: values.unit, name: values.name, email: values.email, pack: values.pack, language: values.language === "en" ? "EN" : "SV", theme });
if (!made.ok) {
  console.error("E-postadressen används redan.");
  process.exit(1);
}
console.log(`Företaget "${values.company}" är skapat med paketet ${made.pack.name.sv}.`);
console.log("Länken gäller i 7 dagar:");
console.log(`${base}/invite/${made.token}`);
process.exit(0);
