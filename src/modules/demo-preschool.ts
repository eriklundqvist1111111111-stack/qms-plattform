/**
 * Förskolans demoföretag, Förskolan Solrosen (docs/demo.md): en liten fristående förskola som är på god väg.
 * Planen mot kränkande behandling är fastställd, gården kontrolleras varje vecka, en utflykt är gjord, och ett
 * par saker väntar. Inga uppgifter om barn: barn skrivs som barn A och barn B. Allt är påhittat. Körs av
 * prisma/seed.ts, utanför appen.
 */
import type { Db } from "@/core/audit";
import type { DemoAction, DemoIds } from "@/core/demo";
import { packOf } from "@/packs/registry";
import { abuseContent } from "./abuse/content-for";
import { introLabels } from "./competence/intro-qr";
import { addChecklists, addCompetence, addCrisis, addDocuments, addFire, addPlaces, addWorkEnv, addYear, ago, NAMES } from "./demo-shared";
import { DEFAULT_CONTENT as EXCURSIONS } from "./excursions/defaults";
import { createReport } from "./reports/report-write";

const PACK = "preschool";

export const PRESCHOOL_ACTIONS: DemoAction[] = [
  { title: "Laga grinden mot gatan", why: "Låset går inte i av sig självt.", who: "staff", due: -2, priority: 1 },
  { title: "Boka besiktning av lekredskapen", who: "admin", due: 14 },
  { title: "Gå igenom rutinen för försvunnet barn på arbetsplatsträffen", who: "admin", due: 21 },
  { title: "Köp nya västar till utflykterna", who: "safety", due: 35 },
  { title: "Sätt upp QR-koden i hallen", priority: 3 },
  { title: "Byt sanden i sandlådan", who: "staff", due: -40, done: 35, comment: "Ny sand, och locket är lagat." },
];

export async function seedPreschoolDemo(db: Db, ids: DemoIds): Promise<void> {
  const { people, now } = ids;
  const place = await addPlaces(db, ["Gården", "Hallen", "Avdelningen Humlan"]);

  // Rapporter med förskolans sorter: en barnolycka som är klar, en som väntar, och något som är trasigt.
  const report = (text: string, where: string, days: number, kind: string, reporterName = "") => createReport(db, { text, place: place[where]!, createdAt: ago(now, days), reporterName, source: "qr", photos: [], kind });
  const done = await report("Barn A ramlade från gungan och fick en bula i pannan.", "Gården", 12, "forskola-barnolycka", "Lena Holm");
  await db.report.update({
    where: { id: done.id },
    data: { status: "DONE", responsibleId: people.staff, todoDone: ["vardnadshavare", "utskriven", "forsakring"], cause: "Gummimattan under gungan hade glidit undan.", fix: "Mattan är fastsatt, och den står med i gårdskontrollen.", fixedById: people.staff, fixedAt: ago(now, 11), verifyNote: "Ligger kvar efter en vecka.", closedById: people.admin, closedAt: ago(now, 5) },
  });
  const waiting = await report("Barn B klämde fingret i dörren till hallen. Vi kylde och tröstade.", "Hallen", 1, "forskola-barnolycka", "Johan Berg");
  await db.report.update({ where: { id: waiting.id }, data: { status: "ONGOING", responsibleId: people.staff, todoDone: ["vardnadshavare"] } });
  await report("En planka i staketet mot parkeringen är lös.", "Gården", 0, "forskola-farligt");

  await addChecklists(db, PACK, [
    { key: "forskola-garden", owner: people.staff, placeId: place["Gården"]!.id, viaQr: true, next: 2 },
    { key: "forskola-brandskydd", owner: people.safety, next: 9 },
  ], now);

  // Kränkande behandling: årets plan är fastställd, en händelse är omhändertagen, och en ska anmälas.
  const plan = abuseContent(PACK).plan;
  await db.abusePlan.create({ data: { content: Object.fromEntries(plan.map((p) => [p.key, p.template.sv])), doneParts: plan.map((p) => p.key), adoptedAt: ago(now, 70), adoptedById: people.admin, adoptedByName: NAMES.admin } });
  await db.abuseCase.createMany({
    data: [
      { number: 1, text: "Barn A fick inte vara med i leken i kojan, och blev ledsen.", serious: false, byStaff: false, placeId: place["Gården"]!.id, placeName: "Gården", reporterId: people.staff, reporterName: NAMES.staff, source: "app", dueFrom: ago(now, 30), createdAt: ago(now, 30), handled: "Vi pratade med barnen om hur man gör när någon vill vara med, och tog upp det på samlingen.", closedAt: ago(now, 29), closedById: people.admin, closedByName: NAMES.admin },
      { number: 2, text: "Barn B har flera gånger den här veckan blivit knuffad av barn C i hallen.", serious: true, byStaff: false, placeId: place["Hallen"]!.id, placeName: "Hallen", reporterName: "Lena Holm", source: "qr", dueFrom: ago(now, 0), createdAt: ago(now, 0) },
    ],
  });
  await db.abuseCounter.create({ data: { last: 2 } });

  // Utflykterna: två mål med riskerna genomgångna, och två utflykter. På den ena blev ett barn hämtat på vägen.
  await db.excursionSite.createMany({
    data: [
      { name: "Storskogen", hazards: ["uppsikt", "fastingar", "giftigt"], measures: "Vi håller oss mellan stigen och den stora stenen. Barnen ska alltid se en vuxen. Vi samlas vid vindskyddet." },
      { name: "Lekparken vid ån", hazards: ["vatten", "trafik"], measures: "En vuxen står alltid mellan barnen och ån. Vi går i led över Storgatan, med västar." },
    ],
  });
  const site = Object.fromEntries((await db.excursionSite.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]));
  const checks = EXCURSIONS.checks.map((c) => c.label.sv);
  await db.excursion.createMany({
    data: [
      { siteId: site["Storskogen"]!, siteName: "Storskogen", children: 14, adults: 3, checks, leaderId: people.staff, leaderName: NAMES.staff, source: "app", startedAt: ago(now, 9, 8), returnedAt: ago(now, 9, 11), returnedChildren: 14, returnedByName: NAMES.staff },
      { siteId: site["Lekparken vid ån"]!, siteName: "Lekparken vid ån", children: 11, adults: 3, checks, leaderName: "Lena Holm", source: "qr", startedAt: ago(now, 2, 8), returnedAt: ago(now, 2, 10), returnedChildren: 10, note: "Barn A blev hämtat av en vårdnadshavare vid parken.", returnedByName: "Lena Holm" },
    ],
  });

  await addWorkEnv(db, ids, PACK);
  await addFire(db, ids, PACK, {
    ownerNote: "Hyresvärden sköter brandlarmet och släckarna. Vi sköter utrymningsvägarna, reglerna för levande ljus, utbildningen och övningarna.",
    landlord: "Solrosens Fastigheter, 010-555 01 31", equipment: "Släckare i hallen och i köket. Brandfilt i köket. Brandvarnare i alla rum.",
    assembly: "Vid flaggstången på gården.", trainingNote: "Räddningstjänsten, hela personalen.",
    drill: { people: 21, seconds: 190, scenario: "Med barnen, på förmiddagen. Anmäld i förväg.", wentWell: "Barnen räknades in vid flaggstången på under fyra minuter.", improve: "Närvarolistan låg kvar på avdelningen. Den hänger nu vid dörren." },
  });
  await addCrisis(db, ids, [["Anna Ek, rektor", "070-174 06 12"], ["Fastighetsjouren", "031-390 06 40"], ["Styrelsens ordförande", "070-174 06 55"]]);
  await addCompetence(db, ids, PACK, [
    { name: NAMES.admin, title: "Rektor", user: "admin", intro: "done", monthsAgo: 50 },
    { name: NAMES.staff, title: "Förskollärare", user: "staff", intro: "done", monthsAgo: 30 },
    { name: NAMES.safety, title: "Barnskötare", user: "safety", intro: "done", monthsAgo: 16 },
    { name: "Omar Said", title: "Barnskötare", intro: "half" },
  ], [
    { name: "Första hjälpen och HLR för barn", validMonths: 24, forAll: true },
    { name: "Brandskyddsutbildning", validMonths: 36 },
    { name: "Arbetet mot kränkande behandling", validMonths: null },
  ], [
    [NAMES.admin, "Första hjälpen och HLR för barn", 10], [NAMES.staff, "Första hjälpen och HLR för barn", 10], [NAMES.safety, "Första hjälpen och HLR för barn", 23],
    [NAMES.staff, "Brandskyddsutbildning", 10], [NAMES.safety, "Brandskyddsutbildning", 10], [NAMES.admin, "Arbetet mot kränkande behandling", 6],
  ]);
  // Vikarier går igenom introduktionen via QR-koden: en har gjort det.
  await db.competenceSetup.create({ data: { introQr: true } });
  const intro = introLabels(packOf(PACK).content.competence?.intro ?? [], "sv").map((p) => p.label);
  await db.introRun.create({ data: { name: "Kim Vikarie", points: intro, placeName: "Hallen", doneAt: ago(now, 4, 7) } });

  await addDocuments(db, ids, PACK, [
    { code: "RUT-001", title: "Rutin för hämtning och lämning", area: "Barnens trygghet", type: "Rutin", owner: "admin", location: "Pärmen Rutiner på kontoret", version: "3", review: 45 },
    { code: "RUT-003", title: "Rutin för sjuka barn och medicin", area: "Barnens trygghet", type: "Rutin", owner: "staff", location: "Pärmen Rutiner på kontoret", version: "2", review: 12 },
    { code: "POL-001", title: "Arbetsmiljöpolicy", area: "Arbetsmiljö", type: "Policy", owner: "safety", location: "Personalpärmen", version: "2", review: 130 },
    { code: "BLA-002", title: "Blankett för barnolycka, att låsa in", area: "Barnens trygghet", type: "Blankett", owner: "admin", location: "Det låsta skåpet på kontoret", version: "1", review: 240 },
  ]);
  await addYear(db, ids, [
    { name: "Besiktning av lekredskapen", months: 12, next: 14, owner: "admin", note: "En besiktning varje år rekommenderas i standarden för lekredskap." },
    { name: "Ventilationskontroll (OVK)", months: 36, next: 300, owner: "admin" },
    { name: "Utrymningsövning med barnen", months: 6, next: 55, owner: "staff" },
    { name: "Medarbetarsamtal", months: 12, next: 170, owner: "admin" },
  ]);
}
