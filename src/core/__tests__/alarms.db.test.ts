import { describe, expect, it } from "vitest";
import { CLIENT_NEW_PER_DAY, DAILY_JOB, jobFailed, jobOk, jobRun, openErrors, recordError, recordThrown, resolveError } from "../alarms";
import { jobState } from "../alarm-rules";
import { prisma } from "../db";

// Larmen mot databasen (docs/sakerhet.md): samma fel räknas upp, ett åtgärdat fel som händer igen öppnas på
// nytt, och inget som pekar ut en kund sparas. Körs med `npm run test:db`.
const stamp = `t${Date.now()}`;

describe("larmen", () => {
  it("samma fel räknas upp, och ett åtgärdat fel som händer igen kommer tillbaka", async () => {
    const place = `/app/(app)/prov-${stamp}/[id]/page`;
    const id = (await recordError({ kind: "render", place, message: "Rad 12 saknas för rut@exempel.se", stack: "Error: Aj\n    at a (x.js:1:1)\n    at b (y.js:2:2)" }))!;
    expect(await recordError({ kind: "render", place, message: "Rad 99 saknas för kim@exempel.se" })).toBe(id);
    const row = await prisma.errorEvent.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ kind: "render", place: `/(app)/prov-${stamp}/[id]`, message: "Rad 12 saknas för ‹e-post›", count: 2, resolvedAt: null, stack: "at a (x.js:1:1)\nat b (y.js:2:2)" });
    expect(row.lastAt.getTime()).toBeGreaterThanOrEqual(row.firstAt.getTime());
    expect((await openErrors()).some((e) => e.id === id)).toBe(true);

    await resolveError(id);
    expect((await openErrors()).some((e) => e.id === id)).toBe(false);
    expect(await recordError({ kind: "render", place, message: "Rad 1 saknas för rut@exempel.se" })).toBe(id);
    expect(await prisma.errorEvent.findUniqueOrThrow({ where: { id } })).toMatchObject({ count: 3, resolvedAt: null });
    // En annan sort på samma plats är ett annat fel.
    expect(await recordError({ kind: "action", place, message: "Rad 1 saknas för rut@exempel.se" })).not.toBe(id);
  });

  it("ramverkets omdirigeringar sparas inte, men kastade fel gör det", async () => {
    const place = `/app/prov2-${stamp}/page`;
    await recordThrown(Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/login;307;" }), "render", place);
    expect(await prisma.errorEvent.count({ where: { place: `/prov2-${stamp}` } })).toBe(0);
    await recordThrown(new TypeError("Kan inte läsa title"), "action", place);
    await recordThrown("bara en text", "route", place);
    const rows = await prisma.errorEvent.findMany({ where: { place: `/prov2-${stamp}` }, orderBy: { firstAt: "asc" } });
    expect(rows.map((r) => [r.kind, r.message])).toEqual([["action", "TypeError: Kan inte läsa title"], ["route", "bara en text"]]);
  });

  it("fel från webbläsaren: adressen sparas utan id, och det finns ett tak per dygn", async () => {
    await prisma.errorEvent.deleteMany({ where: { kind: "client" } });
    const id = (await recordError({ kind: "client", place: "/documents/cmb1x2y3z4a5b6c7d8e9f0g1h?x=1", message: `Fel ${stamp}` }))!;
    expect((await prisma.errorEvent.findUniqueOrThrow({ where: { id } })).place).toBe("/documents/[...]");
    for (let i = 1; i < CLIENT_NEW_PER_DAY; i++) expect(await recordError({ kind: "client", place: "/plan", message: `Olika fel ${stamp} ${"abcdefghijklmnopqrstuvwxyzåäöABCDEFGH"[i]}` })).not.toBeNull();
    // Taket är nått: ett nytt fel tas inte emot, men ett som redan finns räknas upp.
    expect(await recordError({ kind: "client", place: "/plan", message: `Ännu ett nytt fel ${stamp}` })).toBeNull();
    expect(await recordError({ kind: "client", place: "/documents/cmb1x2y3z4a5b6c7d8e9f0g1h", message: `Fel ${stamp}` })).toBe(id);
    expect(await prisma.errorEvent.count({ where: { kind: "client" } })).toBe(CLIENT_NEW_PER_DAY);
    await prisma.errorEvent.deleteMany({ where: { kind: "client" } });
  });

  it("körningen: senast bra och senast fel, och ett fel i körningen blir ett larm", async () => {
    const name = `prov-${stamp}`;
    expect(await jobRun(name)).toBeNull();
    await jobOk(name);
    expect(jobState(await jobRun(name), new Date())).toBe("ok");
    await new Promise((r) => setTimeout(r, 5));
    await jobFailed(name, new Error("Databasen svarade inte för rut@exempel.se"));
    const run = (await jobRun(name))!;
    expect(jobState(run, new Date())).toBe("failed");
    expect(run.lastError).toBe("Databasen svarade inte för ‹e-post›");
    expect(await prisma.errorEvent.findFirst({ where: { kind: "job", place: name } })).toMatchObject({ message: "Error: Databasen svarade inte för ‹e-post›", count: 1 });
    await new Promise((r) => setTimeout(r, 5));
    await jobOk(name);
    expect(jobState(await jobRun(name), new Date())).toBe("ok");
    expect(DAILY_JOB).toBe("daily-reminders");
  });
});
