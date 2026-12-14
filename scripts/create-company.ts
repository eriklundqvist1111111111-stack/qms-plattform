// Nytt företag med en första enhet och en ansvarig. Skriver ut en länk där den ansvariga väljer sitt lösenord.
//
//   npx tsx scripts/create-company.ts --company "Lindens Mekaniska AB" --name "Kim Ek" --email kim@example.se
//     [--unit "Verkstaden"] [--language en] [--brand "#06777b" [--from "#06777b" --to "#2e5f8f" --accent "#fbb045" --font poppins]] [--url https://...]
import { parseArgs } from "node:util";
import { addPerson, createCompany } from "../src/core/accounts";
import { audited, type Actor } from "../src/core/audit";
import { createInvitation } from "../src/core/invitations";
import { withUnit } from "../src/core/scope";
import { DEFAULT_COLORS, themeOf } from "../src/core/theme";

const { values } = parseArgs({
  options: { company: { type: "string" }, unit: { type: "string" }, name: { type: "string" }, email: { type: "string" }, language: { type: "string" }, brand: { type: "string" }, from: { type: "string" }, to: { type: "string" }, accent: { type: "string" }, font: { type: "string" }, url: { type: "string" } },
});
if (!values.company || !values.name || !values.email) {
  console.error('Använd: --company "Företagets namn" --name "Namn" --email e-post [--unit "Enhetens namn"] [--language sv|en] [--brand "#rrggbb" [--from --to --accent "#rrggbb"] [--font space|poppins]] [--url appens adress]');
  process.exit(1);
}
// Företagets eget utseende (docs/utseende.md): huvudfärgen räcker, resten får förval. Toningen blir då jämn.
const theme = values.brand ? themeOf({ brand: values.brand, from: values.from ?? values.brand, to: values.to ?? values.brand, accent: values.accent ?? DEFAULT_COLORS.accent, font: values.font ?? DEFAULT_COLORS.font }) : null;
if (values.brand && !theme) {
  console.error("Utseendet går inte att använda. Färgerna skrivs som #rrggbb, och huvudfärgen och toningen måste vara så mörka att vit text går att läsa på dem.");
  process.exit(1);
}
const base = (values.url ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Det som skriptet gör står i ändringsloggen som "Uppsättning".
const actor: Actor = { id: null, name: "Uppsättning", email: null };

const { company, unit } = await createCompany(actor, values.company, values.unit ?? values.company, { language: values.language === "en" ? "EN" : "SV", theme });
console.log(`Företaget "${company.name}" är skapat.`);
const added = await addPerson(actor, unit.id, { name: values.name, email: values.email, role: "ADMIN" });
if (!added.ok) {
  console.error(added.error === "email-used" ? "E-postadressen används redan av ett annat företag." : "Personen finns redan på enheten.");
  process.exit(1);
}
const token = await withUnit(unit.id, () => audited(actor, (db) => createInvitation(db, added.userId)));
console.log("Länken gäller i 7 dagar:");
console.log(`${base}/invite/${token}`);
process.exit(0);
