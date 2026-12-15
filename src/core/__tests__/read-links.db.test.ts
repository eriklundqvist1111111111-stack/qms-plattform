import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { createReadLink, listReadLinks, openReadLink, READ_LINK_MAX_ACTIVE, readLinkSchema, readLinkState, revokeReadLink } from "../read-links";
import { unscoped, withUnit } from "../scope";
import { hashToken } from "../tokens";
import { setUpCompany } from "../../packs/setup";

// Läslänkarna mot databasen: länken och dess läsare, att den öppnas, går ut och återkallas, att nyckeln
// aldrig loggas, och spärren mellan enheter. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Anna", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const DAY = 86_400_000;

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack: "documents" });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { name: "Anna", companyId: made.companyId };
  const create = async (linkName: string, days = 7, now = new Date()) => (await run((db) => createReadLink(db, by, readLinkSchema.parse({ name: linkName, days: String(days) }), now))) as { token: string; expiresAt: Date };
  const links = () => withUnit(made.unitId, listReadLinks);
  return { ...made, run, by, create, links };
}

describe("en läslänk", () => {
  it("har en egen läsare som inte går att logga in med, inte får e-post och inte syns bland användarna", async () => {
    const c = await company("Lank1");
    const now = new Date();
    const made = await c.create("Maria Berg, Certifiering AB", 14, now);
    expect(made.token.length).toBeGreaterThan(40);
    expect(Math.round((made.expiresAt.getTime() - now.getTime()) / DAY)).toBe(14);
    const link = await withUnit(c.unitId, () => prisma.readLink.findFirstOrThrow({ include: { user: { include: { account: true } } } }));
    // Bara en hash av nyckeln sparas.
    expect(link.tokenHash).toBe(hashToken(made.token));
    expect(link.tokenHash).not.toContain(made.token);
    expect(link).toMatchObject({ name: "Maria Berg, Certifiering AB", createdByName: "Anna", uses: 0, lastUsedAt: null, revokedAt: null });
    expect(link.user).toMatchObject({ name: "Maria Berg, Certifiering AB", role: "READER", active: false, notifyReminders: false, notifyWeekly: false, notifyReports: false });
    expect(link.user.account.email).toMatch(/^lasare-[a-z0-9]+@lank\.invalid$/);
    // Inget lösenord att välja via en inbjudan (""), och inget som går att logga in med.
    expect(link.user.account.passwordHash.startsWith("!")).toBe(true);
    // Den som kan få ansvar för något väljs bland de aktiva användarna: länkens läsare är inte med.
    expect((await withUnit(c.unitId, () => prisma.user.findMany({ where: { active: true }, select: { name: true } }))).map((u) => u.name)).toEqual(["Anna"]);
  });

  it("öppnas med rätt nyckel, och varje gång står i ändringsloggen med namnet den är till", async () => {
    const c = await company("Lank2");
    const made = await c.create("Maria Berg");
    expect(await openReadLink("fel-nyckel")).toBeNull();
    expect(await openReadLink("")).toBeNull();
    const first = await openReadLink(made.token);
    expect(first).toMatchObject({ expiresAt: made.expiresAt });
    await openReadLink(made.token);
    const [link] = await c.links();
    expect(link).toMatchObject({ uses: 2 });
    expect(link!.lastUsedAt).not.toBeNull();
    const log = await prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "ReadLink" }, orderBy: { seq: "asc" } });
    expect(log.map((l) => [l.operation, l.actorName])).toEqual([["INSERT", "Anna"], ["UPDATE", "Maria Berg"], ["UPDATE", "Maria Berg"]]);
    // Nyckeln loggas aldrig, inte heller som hash.
    for (const row of log) expect(JSON.stringify([row.oldData, row.newData])).not.toMatch(/tokenHash|token/);
  });

  it("slutar gälla när tiden går ut eller när den återkallas", async () => {
    const c = await company("Lank3");
    const start = new Date(Date.now() - 10 * DAY);
    const old = await c.create("Gammal länk", 7, start);
    expect(await openReadLink(old.token)).toBeNull();
    // Den gällde medan tiden löpte.
    expect(await openReadLink(old.token, new Date(start.getTime() + 6 * DAY))).not.toBeNull();

    const made = await c.create("Maria Berg");
    const [fresh] = await c.links();
    expect(readLinkState(fresh!)).toBe("active");
    const userId = await c.run((db) => revokeReadLink(db, fresh!.id));
    expect(userId).toBe((await withUnit(c.unitId, () => prisma.readLink.findFirstOrThrow({ where: { id: fresh!.id } }))).userId);
    expect(await openReadLink(made.token)).toBeNull();
    expect(readLinkState((await c.links())[0]!)).toBe("revoked");
    // Att återkalla en gång till ändrar inget.
    const before = await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "ReadLink" } });
    await c.run((db) => revokeReadLink(db, fresh!.id));
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "ReadLink" } })).toBe(before);
  });

  it("ger aldrig mer än att läsa: blir länkens användare något annat än läsare öppnas den inte", async () => {
    const c = await company("Lank4");
    const made = await c.create("Maria Berg");
    const link = await withUnit(c.unitId, () => prisma.readLink.findFirstOrThrow());
    await c.run((db) => db.user.update({ where: { id: link.userId }, data: { role: "ADMIN" } }));
    expect(await openReadLink(made.token)).toBeNull();
  });

  it("högst tjugo länkar gäller samtidigt", async () => {
    const c = await company("Lank5");
    for (let i = 0; i < READ_LINK_MAX_ACTIVE; i++) await c.create(`Revisor ${i + 1}`);
    expect(await c.run((db) => createReadLink(db, c.by, readLinkSchema.parse({ name: "En till", days: "7" })))).toBe("full");
    // En återkallad länk räknas inte.
    await c.run(async (db) => revokeReadLink(db, (await db.readLink.findFirstOrThrow()).id));
    expect(await c.run((db) => createReadLink(db, c.by, readLinkSchema.parse({ name: "En till", days: "7" })))).not.toBe("full");
  });
});

describe("spärren", () => {
  it("länkarna hålls isär mellan enheter, och en länk loggar bara in på sin egen enhet", async () => {
    const a = await company("Lank6");
    const b = await company("Lank6b");
    const made = await a.create("Maria Berg");
    expect(await b.links()).toEqual([]);
    const id = (await a.links())[0]!.id;
    // Den andra enheten kan inte återkalla länken.
    expect(await b.run((db) => revokeReadLink(db, id))).toBeNull();
    const opened = await openReadLink(made.token);
    const user = await unscoped(() => prisma.user.findUniqueOrThrow({ where: { id: opened!.userId }, select: { unitId: true } }));
    expect(user.unitId).toBe(a.unitId);
  });
});
