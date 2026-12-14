import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { addPerson, createCompany } from "../accounts";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { sendEmail } from "../email";
import { runDaily } from "../reminder-job";
import type { DueItem } from "../reminders";
import { withUnit } from "../scope";
import { dueItems } from "../../modules/hook-registry";
import { notifyNewReport } from "../../modules/reports/notify";

// Påminnelserna mot databasen: vem som får vad, att inget skickas två gånger, och att demon aldrig skickar.
// Körs med `npm run test:db`. Företaget är riktigt (demon får ingen e-post) och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const tuesday = new Date("2026-12-15T05:00:00Z");
const monday = new Date("2026-12-21T05:00:00Z");
const day = (iso: string) => new Date(`${iso}T12:00:00+01:00`);
let unit = { id: "", companyId: "" };
let demo = { id: "", companyId: "" };
let anna = "";
let bo = "";
let lena = "";
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const mine = { key: { contains: ":" }, to: { contains: `-${stamp}@` } };
const log = () => withUnit(unit.id, () => prisma.emailLog.findMany({ where: mine, orderBy: { createdAt: "asc" } }));
/** Det modulerna hade skickat med: här en kontroll som Anna ansvarar för. */
const collect = async (u: { id: string }): Promise<DueItem[]> => (u.id === unit.id ? [{ key: "checklist:x", ownerId: anna, title: "Skyddsrond i verkstaden", due: "2026-12-18", source: "Kontroller" }] : []);

beforeAll(async () => {
  const c = await createCompany(actor, `Mejl ${stamp}`, "Verkstaden", { modules: ["reports", "checks", "documents", "year"] });
  unit = { id: c.unit.id, companyId: c.company.id };
  const add = async (name: string, role: "ADMIN" | "STAFF" | "SAFETY_REP") => {
    const r = await addPerson(actor, unit.id, { name, email: mail(name.toLowerCase()), role });
    if (!r.ok) throw new Error(r.error);
    return r.userId;
  };
  anna = await add("Anna", "ADMIN");
  bo = await add("Bo", "STAFF");
  lena = await add("Lena", "SAFETY_REP");
  await withUnit(unit.id, () =>
    audited(actor, async (db) => {
      await db.action.create({ data: { title: "Byt stegen", responsibleId: bo, dueDate: day("2026-12-14") } });
      await db.action.create({ data: { title: "Boka service", responsibleId: bo, dueDate: day("2026-12-18") } });
      await db.action.create({ data: { title: "Beställ glasögon", responsibleId: anna, dueDate: day("2026-12-20") } });
      await db.action.create({ data: { title: "Redan klar", responsibleId: bo, dueDate: day("2026-12-14"), doneAt: new Date("2026-12-14T10:00:00Z") } });
    }),
  );
  const d = await createCompany(actor, `Mejl demo ${stamp}`, "Demoenheten", { isDemo: true, modules: ["reports"] });
  demo = { id: d.unit.id, companyId: d.company.id };
  await addPerson(actor, demo.id, { name: "Demo", email: mail("demo"), role: "ADMIN" });
  await withUnit(demo.id, () => audited(actor, (db) => db.action.create({ data: { title: "Demons åtgärd", dueDate: day("2026-12-14") } })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await audited(actor, (db) => db.company.deleteMany({ where: { id: demo.companyId } }));
  await prisma.$disconnect();
});

describe("morgonens påminnelser", () => {
  it("utan e-posttjänst skickas inget, men det som skulle ha skickats loggas", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await runDaily(collect, tuesday);
    expect(fetch).not.toHaveBeenCalled();
    const rows = await log();
    expect(rows.map((r) => [r.key, r.to, r.subject, r.status, r.error])).toEqual([
      [`daily:${anna}:2026-12-15`, mail("anna"), `Mejl ${stamp}: Snart: Skyddsrond i verkstaden`, "SKIPPED", "not-configured"],
      [`daily:${bo}:2026-12-15`, mail("bo"), `Mejl ${stamp}: Försenat: Byt stegen`, "SKIPPED", "not-configured"],
    ]);
  });

  it("samma mejl skickas aldrig två gånger, även om körningen görs om", async () => {
    await runDaily(collect, tuesday);
    await runDaily(collect, new Date(tuesday.getTime() + 3_600_000));
    expect(await log()).toHaveLength(2);
  });

  it("måndag: veckans sammanfattning via Resend, till dem som vill ha den", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "QMS <qms@example.se>");
    vi.stubEnv("APP_URL", "https://qms.example.se/");
    const calls: { to: string[]; from: string; subject: string; text: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://api.resend.com/emails");
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
      calls.push(JSON.parse(String(init.body)));
      return new Response("{}", { status: 200 });
    }));
    await withUnit(unit.id, () => audited(actor, (db) => db.user.update({ where: { id: bo }, data: { notifyWeekly: false } })));
    await runDaily(collect, monday);
    // Bo har valt bort den. Lena har inget eget och är inte ansvarig för enheten: inget mejl.
    expect(calls.map((c) => c.to)).toEqual([[mail("anna")]]);
    expect(calls[0]).toMatchObject({ from: "QMS <qms@example.se>", subject: `Mejl ${stamp}: Veckan som kommer` });
    expect(calls[0]!.text).toContain("Försenat:\n- Skyddsrond i verkstaden (Kontroller, senast 18 dec)\n- Beställ glasögon (Handlingsplanen, senast 20 dec)");
    expect(calls[0]!.text).toContain("På hela Verkstaden: 4 försenade och 0 som ska vara klara den här veckan.");
    expect(calls[0]!.text).toContain("https://qms.example.se/overview");
    expect(calls[0]!.text).not.toContain("Redan klar");
    expect((await log()).at(-1)).toMatchObject({ key: `weekly:${anna}:2026-12-21`, status: "SENT", error: null });
  });

  it("ett fel från tjänsten loggas, och stoppar inte de andra", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "QMS <qms@example.se>");
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"message":"Domain not verified"}', { status: 403 })));
    const status = await withUnit(unit.id, () => sendEmail({ key: `test:${stamp}`, to: mail("anna"), subject: "Prov", text: "Prov", isDemo: false }));
    expect(status).toBe("FAILED");
    expect((await log()).at(-1)).toMatchObject({ status: "FAILED", error: '403 {"message":"Domain not verified"}' });
    // Texten sparas aldrig, bara ämnesraden.
    expect(Object.keys((await log())[0]!)).not.toContain("text");
  });

  it("demon hoppas över helt, och modulerna lämnar sina datum", async () => {
    expect(await withUnit(demo.id, () => prisma.emailLog.count())).toBe(0);
    // Modulernas krokar: en aktivitet i Året och en checklista, till den som ansvarar.
    await withUnit(unit.id, () =>
      audited(actor, async (db) => {
        await db.activity.create({ data: { name: "Internrevision", intervalMonths: 12, nextAt: new Date("2026-12-18T00:00:00Z"), ownerId: lena } });
        await db.checklist.create({ data: { name: "Avstängd kontroll", items: ["A"], nextAt: new Date("2026-12-18T00:00:00Z"), ownerId: lena, active: false } });
        await db.checklist.create({ data: { name: "Veckokontroll", items: ["A"], interval: "w1", nextAt: new Date("2026-12-19T00:00:00Z"), ownerId: bo } });
      }),
    );
    const due = await withUnit(unit.id, () => dueItems({ company: { isDemo: false, modules: ["checks", "year"] } }, "sv"));
    expect(due.map((d) => [d.title, d.ownerId, d.due, d.source]).sort()).toEqual([["Internrevision", lena, "2026-12-18", "Året"], ["Veckokontroll", bo, "2026-12-19", "Kontroller"]]);
    // En avstängd modul lämnar ingenting.
    expect(await withUnit(unit.id, () => dueItems({ company: { isDemo: false, modules: [] } }, "sv"))).toEqual([]);
  });
});

describe("mejlet när en rapport kommer in", () => {
  it("går till ansvariga och skyddsombud som vill ha det, utan rapportens text", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "QMS <qms@example.se>");
    vi.stubEnv("APP_URL", "https://qms.example.se");
    const calls: { to: string[]; subject: string; text: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return new Response("{}", { status: 200 });
    }));
    await withUnit(unit.id, () => audited(actor, (db) => db.user.update({ where: { id: lena }, data: { notifyReports: false } })));
    const report = { id: `rep-${stamp}`, number: 12, placeName: "Lagret" };
    await notifyNewReport({ id: unit.id, companyName: "Lindens", isDemo: false }, report, "sv");
    expect(calls.map((c) => c.to)).toEqual([[mail("anna")]]);
    expect(calls[0]!.subject).toBe("Lindens: Ny avvikelse, ärende 12");
    expect(calls[0]!.text).toBe(`Ärende 12 har kommit in via QR-koden på Lagret.\n\nÖppna appen:\nhttps://qms.example.se/reports/rep-${stamp}\n\nDu får det här från QMS. Under Inställningar väljer du vad du vill ha via e-post.`);
    // En gång till: inget nytt mejl.
    await notifyNewReport({ id: unit.id, companyName: "Lindens", isDemo: false }, report, "sv");
    expect(calls).toHaveLength(1);
    // Demon skickar aldrig, men loggar vad som skulle ha skickats.
    await notifyNewReport({ id: demo.id, companyName: "Demo", isDemo: true }, report, "sv");
    expect(calls).toHaveLength(1);
    expect(await withUnit(demo.id, () => prisma.emailLog.findMany({ select: { status: true, error: true } }))).toEqual([{ status: "SKIPPED", error: "demo" }]);
  });
});
