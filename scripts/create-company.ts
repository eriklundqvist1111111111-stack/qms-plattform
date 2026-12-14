// Nytt företag med en första enhet och en ansvarig. Skriver ut en länk där den ansvariga väljer sitt lösenord.
//
//   npx tsx scripts/create-company.ts --company "Lindens Mekaniska AB" --name "Kim Ek" --email kim@example.se
//     [--unit "Verkstaden"] [--language en] [--url https://...]
import { parseArgs } from "node:util";
import { addPerson, createCompany } from "../src/core/accounts";
import { audited, type Actor } from "../src/core/audit";
import { createInvitation } from "../src/core/invitations";
import { withUnit } from "../src/core/scope";

const { values } = parseArgs({
  options: { company: { type: "string" }, unit: { type: "string" }, name: { type: "string" }, email: { type: "string" }, language: { type: "string" }, url: { type: "string" } },
});
if (!values.company || !values.name || !values.email) {
  console.error('Använd: --company "Företagets namn" --name "Namn" --email e-post [--unit "Enhetens namn"] [--language sv|en] [--url appens adress]');
  process.exit(1);
}
const base = (values.url ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Det som skriptet gör står i ändringsloggen som "Uppsättning".
const actor: Actor = { id: null, name: "Uppsättning", email: null };

const { company, unit } = await createCompany(actor, values.company, values.unit ?? values.company, { language: values.language === "en" ? "EN" : "SV" });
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
