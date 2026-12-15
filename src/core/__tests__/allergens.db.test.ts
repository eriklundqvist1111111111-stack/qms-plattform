import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { messages } from "../../modules/allergens/messages";
import { dishSchema } from "../../modules/allergens/rules";
import { guestListByCode, loadAllergens } from "../../modules/allergens/store";
import { createDish, removeDish, reviewList, updateDish } from "../../modules/allergens/write";
import { DEMO_MODULES } from "../../modules/demo";
import { dueItems, evidenceFor, exportsFor, HOOKS } from "../../modules/hook-registry";
import { setUpCompany } from "../../packs/setup";

// Allergenlistan mot databasen: rätterna, kontrollen av hela listan, vad som händer när menyn ändras,
// gästernas sida via koden, kopplingen till översikten, Året, guiden, kravlistan och revisionsmappen,
// ändringsloggen och spärren mellan enheter. Körs med `npm run test:db`. Företagen är riktiga och blir
// kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

async function kitchen(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Köket", name: "Karin", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "kitchen" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const hooks = HOOKS.allergens!;
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  const dish = (dishName: string, allergens: string[], extra: Record<string, string> = {}, now?: Date) => run((db) => createDish(db, dishSchema.parse({ name: dishName, allergens, ...(allergens.length ? {} : { none: "1" }), ...extra }), now));
  const load = (day = today) => withUnit(made.unitId, () => loadAllergens(day));
  const evidence = async () => (await withUnit(made.unitId, () => evidenceFor(row, { lang: "sv", warnDays: 30, pack: row.pack }))).get("allergens.list")!;
  const facts = () => withUnit(made.unitId, () => hooks.facts!());
  return { ...made, row, admin, run, hooks, ctx, dish, load, evidence, facts, by: { id: admin.id, name: admin.name } };
}

describe("rätterna", () => {
  it("läggs in med sina allergener, och samma namn kan bara finnas en gång under en rubrik", async () => {
    const c = await kitchen("Allerg1");
    expect(c.row.modules).toContain("allergens");
    expect(await c.load()).toMatchObject({ dishes: [], code: null, state: { kind: "empty" } });
    expect(await c.evidence()).toMatchObject({ module: "allergens", status: "missing", text: "Inga rätter är inlagda i allergenlistan." });

    const made = (await c.dish("Köttbullar med mos", ["mjolk", "gluten", "agg"], { heading: "Lunch", guestNote: "Kan fås glutenfri" })) as { id: string };
    expect(await c.dish("köttbullar med mos", ["mjolk"], { heading: "lunch" })).toBe("used");
    // Samma namn under en annan rubrik är en annan rätt.
    expect(await c.dish("Köttbullar med mos", ["mjolk"], { heading: "Barnmeny" })).toMatchObject({ id: expect.any(String) });
    await c.dish("Fruktsallad", [], { heading: "Fika" });
    const list = await c.load();
    // Bokstavsordning, och allergenerna i förordningens ordning oavsett hur de kryssades.
    expect(list.dishes.map((d) => [d.name, d.heading, d.allergens])).toEqual([["Fruktsallad", "Fika", []], ["Köttbullar med mos", "Lunch", ["gluten", "agg", "mjolk"]], ["Köttbullar med mos", "Barnmeny", ["mjolk"]]]);
    // Gästernas kod lades upp med den första rätten.
    expect(list.code).toMatch(/^[a-kmnp-z2-9]{12}$/);
    expect(list.state.kind).toBe("never");

    // Det som inte har ändrats sparas inte om. En rätt som inte finns går inte att ändra.
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "Dish" } }));
    const before = await logged();
    const same = dishSchema.parse({ name: "Köttbullar med mos", heading: "Lunch", allergens: ["agg", "gluten", "mjolk"], guestNote: "Kan fås glutenfri" });
    expect(await c.run((db) => updateDish(db, made.id, same))).toBe("ok");
    expect(await logged()).toBe(before);
    expect(await c.run((db) => updateDish(db, made.id, { ...same, heading: "Barnmeny" }))).toBe("used");
    expect(await c.run((db) => updateDish(db, "finns-inte", same))).toBe("gone");
    expect(await c.run((db) => updateDish(db, made.id, { ...same, allergens: ["gluten", "agg", "mjolk", "selleri"] }))).toBe("ok");
    expect(await logged()).toBe(before + 1);
  });
});

describe("kontrollen", () => {
  it("hela listan stämmer: guiden, kravlistan och Året följer med, och en ändrad meny ska kontrolleras igen", async () => {
    const c = await kitchen("Allerg2");
    const soup = (await c.dish("Soppa", ["selleri"])) as { id: string };
    await c.dish("Bulle", ["gluten", "mjolk", "agg"]);
    // Inte kontrollerad: det syns på översikten utan att brådska, och guiden ser det inte än.
    expect((await c.hooks.todo!(c.ctx)).map((t) => [t.title, t.text, t.urgent])).toEqual([["Kontrollera allergenlistan", "Rätter: 2. Listan är inte kontrollerad än.", false]]);
    expect(await c.facts()).toEqual([]);
    expect(await c.evidence()).toMatchObject({ status: "review", text: "Rätter: 2. Allergenlistan är inte kontrollerad." });
    expect(await c.hooks.scheduled!(c.ctx)).toBeNull();

    await c.run((db) => reviewList(db, c.by));
    const ok = await c.load();
    expect(ok.state).toMatchObject({ kind: "ok", reviewedAt: today, nextAt: addMonths(today, 3), late: false });
    expect(ok.reviewedByName).toBe(c.admin.name);
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.hooks.badge!(c.ctx)).toBeNull();
    expect(await c.facts()).toEqual(["allergens.reviewed"]);
    expect((await c.evidence()).status).toBe("ok");
    expect((await c.hooks.scheduled!(c.ctx))!.items).toMatchObject([{ name: "Kontrollera allergenlistan", nextAt: addMonths(today, 3), href: "/allergens" }]);
    expect((await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).find((d) => d.key === "allergens-review")).toMatchObject({ due: addMonths(today, 3), ownerId: null });

    // Menyn ändras: listan ska kontrolleras inom en vecka, räknat från den första ändringen.
    const first = new Date(Date.now() - 3 * 86_400_000);
    await c.run((db) => updateDish(db, soup.id, dishSchema.parse({ name: "Soppa", allergens: ["selleri", "mjolk"] }), first));
    await c.dish("Räksmörgås", ["kraftdjur", "agg", "gluten"]);
    const changed = await c.load();
    expect(changed.state).toMatchObject({ kind: "changed", late: false, nextAt: todayIso(new Date(first.getTime() + 7 * 86_400_000)) });
    expect(await c.facts()).toEqual([]);
    expect(await c.evidence()).toMatchObject({ status: "review", text: "Rätter: 3. Menyn har ändrats sedan allergenlistan kontrollerades." });
    expect((await c.hooks.todo!(c.ctx)).map((t) => [t.title, t.urgent])).toEqual([["Kontrollera allergenlistan: menyn har ändrats", false]]);
    // En vecka senare brådskar det, med en siffra i menyn.
    const later = { ...c.ctx, now: new Date(Date.now() + 6 * 86_400_000) };
    expect((await c.hooks.todo!(later)).map((t) => t.urgent)).toEqual([true]);
    expect(await c.hooks.badge!(later)).toMatchObject({ count: 1, hot: true });

    // En ny kontroll nollställer, och att ta bort en rätt är också en ändring av menyn.
    await c.run((db) => reviewList(db, c.by));
    expect((await c.load()).state.kind).toBe("ok");
    await c.run((db) => removeDish(db, soup.id));
    expect((await c.load()).state.kind).toBe("changed");
    await c.run((db) => reviewList(db, c.by));

    // Tre månader senare är kontrollen för gammal.
    const old = await c.load(addMonths(today, 4));
    expect(old.state).toMatchObject({ kind: "old", late: true });
    const then = { ...c.ctx, now: new Date(Date.now() + 125 * 86_400_000) };
    expect((await c.hooks.todo!(then)).map((t) => [t.title, t.urgent])).toEqual([["Se över allergenlistan", true]]);
  });

  it("står i ändringsloggen med ord, utan gästernas kod", async () => {
    const c = await kitchen("Allerg3");
    await c.dish("Bulle", ["gluten", "mjolk"]);
    await c.run((db) => reviewList(db, c.by));
    const rows = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: { in: ["Dish", "AllergenList"] } }, orderBy: { seq: "asc" } }));
    const titles = rows.map((r) => c.hooks.audit!(r as unknown as Parameters<NonNullable<typeof c.hooks.audit>>[0], "sv")!);
    expect(titles.map((t) => t.title)).toEqual(["Lade till rätten Bulle i allergenlistan", "Lade upp allergenlistan", "Kontrollerade allergenlistan: hela listan stämmer"]);
    expect(titles[0]!.show?.("allergens", ["gluten", "mjolk"])).toBe("Gluten och mjölk");
    expect(titles[1]!.hidden).toContain("code");
    expect(messages.sv.auditListChanged).toBe("Allergenlistan har ändrats sedan den kontrollerades");
  });
});

describe("gästernas sida, revisionsmappen och spärren", () => {
  it("koden ger den enhetens rätter och inget annat, och en annan enhet ser ingenting", async () => {
    const c = await kitchen("Allerg4");
    const other = await kitchen("Allerg5");
    await c.dish("Räksmörgås", ["kraftdjur", "agg", "gluten"], { heading: "Lunch", guestNote: "Kan fås utan bröd" });
    await other.dish("Kanelbulle", ["gluten", "mjolk", "agg"]);
    const code = (await c.load()).code!;
    const guest = (await guestListByCode(code))!;
    expect(guest.companyName).toBe(c.row.name);
    expect(guest.dishes.map((d) => [d.name, d.heading, d.allergens, d.guestNote])).toEqual([["Räksmörgås", "Lunch", ["gluten", "kraftdjur", "agg"], "Kan fås utan bröd"]]);
    expect(guest.company.modules).toContain("allergens");
    // En okänd kod, och en kod med fel form, ger samma svar.
    expect(await guestListByCode("abcdefghjkmn")).toBeNull();
    expect(await guestListByCode("x' OR 1=1 --")).toBeNull();
    expect(await guestListByCode("")).toBeNull();
    // Den andra enhetens kod ger den andra enhetens rätter.
    const theirs = (await guestListByCode((await other.load()).code!))!;
    expect(theirs.dishes.map((d) => d.name)).toEqual(["Kanelbulle"]);
    expect((await other.load()).dishes.map((d) => d.name)).toEqual(["Kanelbulle"]);

    // Revisionsmappen: rätterna som de är i dag.
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = files.find((f) => f.name === "Allergener")!;
    expect(file.rows.map((r) => r.slice(0, 4))).toEqual([["Räksmörgås", "Lunch", "Gluten, kräftdjur och ägg", "Kan fås utan bröd"]]);
    for (const r of file.rows) expect(r.length).toBe(file.columns.length);
    // Är modulen avstängd finns varken underlaget eller filen.
    const off = { ...c.row, modules: c.row.modules.filter((k) => k !== "allergens") };
    expect((await withUnit(c.unitId, () => evidenceFor(off, { lang: "sv", warnDays: 30, pack: off.pack }))).has("allergens.list")).toBe(false);
    expect((await withUnit(c.unitId, () => exportsFor(off, { lang: "sv", from: today, to: today, warnDays: 30, pack: off.pack }))).some((f) => f.name === "Allergener")).toBe(false);
  });

  it("demon är en verkstad och har ingen allergenlista", () => {
    expect(DEMO_MODULES).not.toContain("allergens");
    expect(DEMO_MODULES).toContain("logs");
  });
});
