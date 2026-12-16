/**
 * Kökets demoföretag, Bistro Hamnen (docs/demo.md): en liten restaurang med egenkontrollen igång. Kylarna
 * loggas varje dag, en leverans kom för varm, allergenlistan är kontrollerad, och ett par saker väntar.
 * Allt är påhittat. Körs av prisma/seed.ts, utanför appen.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import type { DemoAction, DemoIds } from "@/core/demo";
import { newPlaceCode } from "@/core/places";
import { withinLimits } from "@/core/numbers";
import { packOf } from "@/packs/registry";
import { addChecklists, addCompetence, addCrisis, addDocuments, addFire, addPlaces, addWorkEnv, addYear, ago, NAMES, shiftDay } from "./demo-shared";
import { createReport } from "./reports/report-write";

const PACK = "kitchen";

export const KITCHEN_ACTIONS: DemoAction[] = [
  { title: "Byt tätningslisten på kyl 2", why: "Dörren sluter inte tätt, och kylen går varmt på eftermiddagen.", who: "staff", due: -3, priority: 1 },
  { title: "Boka service av fettavskiljaren", who: "admin", due: 12 },
  { title: "Gå igenom allergenlistan med extrapersonalen", who: "staff", due: 20 },
  { title: "Köp en ny stektermometer", who: "safety", due: 30 },
  { title: "Sätt upp handtvättsinstruktionen vid personalingången", priority: 3 },
  { title: "Märk hyllorna i torrförrådet", who: "staff", due: -20, done: 18, comment: "Nya etiketter, och allergenerna har en egen hylla." },
];

export async function seedKitchenDemo(db: Db, ids: DemoIds): Promise<void> {
  const { people, now } = ids;
  const today = todayIso(now);
  const place = await addPlaces(db, ["Köket", "Kylrummet", "Serveringen"]);

  // Avvikelser: en åtgärdad, en som pågår och en ny.
  const report = (text: string, where: string, days: number, reporterName = "") => createReport(db, { text, place: place[where]!, createdAt: ago(now, days), reporterName, source: "qr", photos: [] });
  const done = await report("Diskmaskinen når inte 85 grader i slutsköljet.", "Köket", 16, NAMES.staff);
  await db.report.update({ where: { id: done.id }, data: { status: "DONE", responsibleId: people.staff, cause: "Värmeelementet var igenkalkat.", fix: "Teknikern har bytt elementet och avkalkat maskinen.", fixedById: people.staff, fixedAt: ago(now, 13), verifyNote: "Mätt 86 grader tre dagar i rad.", closedById: people.admin, closedAt: ago(now, 9) } });
  const ongoing = await report("Golvbrunnen vid diskbänken luktar och rinner undan dåligt.", "Köket", 3);
  await db.report.update({ where: { id: ongoing.id }, data: { status: "ONGOING", responsibleId: people.safety } });
  await report("En gäst sa att sojasåsen på bordet saknade märkning om vete.", "Serveringen", 0, "Lena Holm");

  // Checklistorna ur paketets förslag. Öppna och stänga köket görs varje dag, via QR-koden i köket.
  await addChecklists(db, PACK, [
    { key: "oppna", owner: people.staff, placeId: place["Köket"]!.id, viaQr: true, next: 0 },
    { key: "stanga", owner: people.staff, placeId: place["Köket"]!.id, viaQr: true, next: 0 },
    { key: "stadning-vecka", owner: people.safety, next: 3 },
    { key: "brandskydd", owner: people.staff, next: 11 },
    { key: "skyddsrond", owner: people.safety, next: 70 },
  ], now);

  // Loggarna: två kylar, en frys och varmhållningen. Kyl 2 gick för varmt i förrgår.
  const points = [
    { name: "Kyl 1, mejeri", kind: "kyl", max: 8, min: null, where: "Kylrummet", values: [4.5, 5, 4, 4.5, 5, 5.5, 4.5, 4, 5, 4.5] },
    { name: "Kyl 2, kött och fisk", kind: "kyl", max: 8, min: null, where: "Kylrummet", values: [3.5, 4, 4, 3.5, 4.5, 4, 5, 9.5, 4, 3.5] },
    { name: "Frysen", kind: "frys", max: -18, min: null, where: "Kylrummet", values: [-20, -21, -20, -19.5, -20, -21, -20, -20, -19, -20] },
    { name: "Varmhållning, lunchbuffén", kind: "varmhallning", max: null, min: 60, where: "Serveringen", values: [68, 65, 70, 66, 64, 67, 69, 65, 66, 68] },
  ];
  for (const p of points) {
    const point = await db.logPoint.create({ data: { name: p.name, kind: p.kind, measure: "°C", min: p.min, max: p.max, every: "daily", placeId: place[p.where]!.id }, select: { id: true } });
    await db.logReading.createMany({
      data: p.values.map((value, i) => {
        const ok = withinLimits(value, p);
        return {
          pointId: point.id, pointName: p.name, value, measure: "°C", min: p.min, max: p.max, ok,
          handled: ok ? "" : "Flyttade maten till en annan kyl", note: ok ? "" : "Dörren hade inte gått igen. Tätningslisten är sliten: åtgärd i handlingsplanen.",
          doneById: i % 3 === 0 ? null : people.staff, doneByName: NAMES.staff, source: i % 3 === 0 ? "qr" : "app", measuredAt: ago(now, p.values.length - 1 - i, 6),
        };
      }),
    });
  }

  // Leverantörerna, med intyg. Fiskhandlarens avtal går ut snart.
  await db.supplier.createMany({
    data: [
      { name: "Grossisten Väst AB", supplies: "Kolonial, mejeri och frysvaror", contact: "Mats Öhrn", phone: "031-555 01 40", critical: true, ownerId: people.admin },
      { name: "Hamnens Fisk", supplies: "Färsk fisk och skaldjur", contact: "Karin Sjö", critical: true, ownerId: people.staff },
      { name: "Bageriet på hörnet", supplies: "Bröd" },
    ],
  });
  const supplier = Object.fromEntries((await db.supplier.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]));
  await db.supplierCert.createMany({
    data: [
      { supplierId: supplier["Grossisten Väst AB"]!, supplierName: "Grossisten Väst AB", name: "Avtal", expiresAt: fromIso(addMonths(today, 16)), location: "Pärmen Avtal på kontoret" },
      { supplierId: supplier["Hamnens Fisk"]!, supplierName: "Hamnens Fisk", name: "Registrering hos kommunen", expiresAt: fromIso(shiftDay(now, 24)), location: "Pärmen Avtal på kontoret" },
    ],
  });

  // Leveranserna: fisken kom för varm i förra veckan, och en del skickades tillbaka.
  const content = packOf(PACK).content.deliveries;
  const checks = (wrong: string[] = []) => (content?.checks ?? []).map((c) => ({ key: c.key, text: c.text.sv, ok: !wrong.includes(c.key) }));
  const cold = (value: number) => [{ key: "kyl", label: "Kylvaror", value, measure: "°C", min: null, max: 8, ok: value <= 8 }];
  const deliveries = [
    { supplier: "Grossisten Väst AB", what: "Mejeri och kolonial", days: 8, temp: 5 },
    { supplier: "Hamnens Fisk", what: "Torskrygg och räkor", days: 6, temp: 11, note: "Torsken höll 11 grader. Den skickades tillbaka med bilen, räkorna var i ordning." },
    { supplier: "Bageriet på hörnet", what: "Bröd", days: 2 },
    { supplier: "Grossisten Väst AB", what: "Mejeri, grönsaker och frysvaror", days: 1, temp: 4.5 },
  ];
  await db.delivery.createMany({
    data: deliveries.map((d, i) => ({
      supplierName: d.supplier, subjectKind: "suppliers", subjectId: supplier[d.supplier] ?? "", what: d.what, readings: d.temp === undefined ? [] : cold(d.temp), checks: checks(),
      outcome: d.note ? "part" : "all", ok: !d.note, note: d.note ?? "", placeId: place["Kylrummet"]!.id, placeName: "Kylrummet",
      doneById: i % 2 ? people.staff : null, doneByName: NAMES.staff, source: i % 2 ? "app" : "qr", receivedAt: ago(now, d.days, 7),
    })),
  });

  // Allergenlistan: veckans rätter, kontrollerad förra veckan.
  await db.dish.createMany({
    data: [
      { name: "Stekt torskrygg med äggsås och potatis", heading: "Lunch", allergens: ["fisk", "agg", "mjolk"] },
      { name: "Pasta med svamp och grädde", heading: "Lunch", allergens: ["gluten", "mjolk"], guestNote: "Kan fås glutenfri." },
      { name: "Linsgryta med kokosmjölk", heading: "Lunch", allergens: [] },
      { name: "Räksmörgås", heading: "Lunch", allergens: ["gluten", "kraftdjur", "agg", "mjolk"] },
      { name: "Kanelbulle", heading: "Fika", allergens: ["gluten", "mjolk", "agg"] },
      { name: "Chokladboll", heading: "Fika", allergens: ["gluten", "mjolk"], guestNote: "Bakas i ett kök där nötter hanteras." },
    ],
  });
  await db.allergenList.create({ data: { code: newPlaceCode(), reviewedAt: ago(now, 6), reviewedById: people.staff, reviewedByName: NAMES.staff } });

  await addWorkEnv(db, ids, PACK);
  await addFire(db, ids, PACK, {
    ownerNote: "Hyresvärden sköter brandlarmet och släckarna. Vi sköter köksfläktens rengöring, utrymningsvägarna och övningarna.",
    landlord: "Hamnfastigheter, 010-555 01 77", equipment: "Släckare och brandfilt i köket, släckare vid entrén. Fläktkåpan har eget släcksystem.",
    assembly: "På kajen framför entrén.", trainingNote: "Räddningstjänsten, hela personalen.",
    drill: { people: 7, seconds: 140, scenario: "Brand i fritösen, under förberedelserna.", wentWell: "Gasen stängdes av direkt, och alla gick ut samma väg.", improve: "Ingen tog med närvarolistan. Den hänger nu vid personalingången." },
  });
  await addCrisis(db, ids, [["Anna Ek, ägare", "070-174 06 12"], ["Fastighetsjouren", "031-390 06 40"], ["Kylteknikern, jour", "031-390 06 71"]]);
  await addCompetence(db, ids, PACK, [
    { name: NAMES.admin, title: "Ägare", user: "admin", intro: "done", monthsAgo: 40 },
    { name: NAMES.staff, title: "Kökschef", user: "staff", intro: "done", monthsAgo: 30 },
    { name: NAMES.safety, title: "Servering", user: "safety", intro: "done", monthsAgo: 14 },
    { name: "Omar Said", title: "Kock", intro: "done", monthsAgo: 8 },
    { name: "Elin Vik", title: "Extra, helger", intro: "half" },
  ], [
    { name: "Livsmedelshygien", validMonths: 36, forAll: true },
    { name: "Brandskyddsutbildning", validMonths: 36 },
    { name: "Första hjälpen och HLR", validMonths: 12 },
    { name: "Allergener och specialkost", validMonths: null },
  ], [
    [NAMES.admin, "Livsmedelshygien", 20], [NAMES.staff, "Livsmedelshygien", 20], [NAMES.safety, "Livsmedelshygien", 14], ["Omar Said", "Livsmedelshygien", 8],
    [NAMES.staff, "Brandskyddsutbildning", 10], [NAMES.safety, "Brandskyddsutbildning", 10],
    [NAMES.staff, "Första hjälpen och HLR", 11], [NAMES.staff, "Allergener och specialkost", 20], [NAMES.safety, "Allergener och specialkost", 14],
  ]);
  await addDocuments(db, ids, PACK, [
    { code: "EGK-001", title: "Egenkontrollprogram", area: "Egenkontroll", type: "Rutin", owner: "admin", location: "Pärmen Egenkontroll i köket", version: "4", review: 60 },
    { code: "EGK-004", title: "Rutin för allergener och specialkost", area: "Egenkontroll", type: "Rutin", owner: "staff", location: "Pärmen Egenkontroll i köket", version: "2", review: 14 },
    { code: "INS-002", title: "Rengöring av skärmaskinen", area: "Egenkontroll", type: "Instruktion", owner: "staff", location: "Sitter vid maskinen", version: "1", review: 200 },
    { code: "POL-001", title: "Arbetsmiljöpolicy", area: "Arbetsmiljö", type: "Policy", owner: "safety", location: "Personalpärmen", version: "2", review: 110 },
  ]);
  await addYear(db, ids, [
    { name: "Genomgång av egenkontrollprogrammet", months: 12, next: 60, owner: "admin" },
    { name: "Rengöring av köksfläkten", months: 6, next: 25, owner: "staff", note: "Sotaren. Protokollet sparas i pärmen Brandskydd." },
    { name: "Skadedjurskontroll", months: 3, next: 40, owner: "staff" },
    { name: "Medarbetarsamtal", months: 12, next: 150, owner: "admin" },
  ]);
}
