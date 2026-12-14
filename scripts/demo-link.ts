// En personlig demolänk utan anmälan, för att köra appen lokalt och för webbläsartesterna (docs/demo.md).
// Skriver ut länken på sista raden.
//
//   npx tsx scripts/demo-link.ts [--name "Namn"] [--url https://...]
import { parseArgs } from "node:util";
import { prisma } from "../src/core/db";
import { createDemoLink } from "../src/core/demo-request-store";

const { values } = parseArgs({ options: { name: { type: "string" }, url: { type: "string" } } });
const base = (values.url ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const request = await prisma.demoRequest.create({ data: { name: values.name ?? "Lokal körning", company: "Skript", email: "demo@test.invalid" } });
const link = await createDemoLink(request.id);
console.log(`${base}/demo/${link!.token}`);
await prisma.$disconnect();
