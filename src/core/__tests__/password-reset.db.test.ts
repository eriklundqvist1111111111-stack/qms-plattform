import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { setCompanyStatus } from "../company-store";
import { prisma } from "../db";
import { createInvitation, findInvitation } from "../invitations";
import { requestReset, RESET_MAX_PER_HOUR, RESET_MINUTES, resetAvailable } from "../password-reset";
import { getProvider, saveProvider } from "../provider";
import { unscoped, withUnit } from "../scope";
import { setUpCompany } from "../../packs/setup";

// Glömt lösenord via e-post och leverantörens uppgifter (docs/kunder.md). Körs med `npm run test:db`. E-post är
// inte kopplad i testerna, så länken skickas inte: den lämnas tillbaka till testet (`force`).
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };

async function company(name: string) {
  const email = `${name.toLowerCase()}-${stamp}@test.invalid`;
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  // Rut har valt ett lösenord.
  await withUnit(made.unitId, () => audited(actor, (db) => db.account.update({ where: { email }, data: { passwordHash: "x" } })));
  return { ...made, email };
}

describe("glömt lösenord via e-post", () => {
  it("utan e-post och appens adress skickas inget, och den som frågar får veta det", async () => {
    expect(resetAvailable()).toBe(false);
    expect(await requestReset("vem-som-helst@test.invalid")).toEqual({ status: "off" });
  });

  it("en länk som gäller en timme, högst en per kvart, och samma svar för en adress som inte finns", async () => {
    const c = await company("Glomt1");
    const now = new Date("2027-03-01T09:00:00Z");
    expect(await requestReset(`finns-inte-${stamp}@test.invalid`, now, { force: true })).toEqual({ status: "none" });
    expect(await requestReset("", now, { force: true })).toEqual({ status: "none" });

    // Stora bokstäver och mellanslag spelar ingen roll.
    const first = await requestReset(`  ${c.email.toUpperCase()} `, now, { force: true });
    expect(first.status).toBe("sent");
    const inv = await findInvitation(first.token!, now);
    expect(inv).toMatchObject({ reset: true, user: { name: "Rut" } });
    expect(inv!.expiresAt.getTime() - now.getTime()).toBe(RESET_MINUTES * 60_000);
    // Efter en timme gäller den inte.
    expect(await findInvitation(first.token!, new Date(now.getTime() + 61 * 60_000))).toBeNull();

    // En gång till samma kvart: ingen ny länk, och den första gäller kvar.
    expect(await requestReset(c.email, new Date(now.getTime() + 60_000), { force: true })).toEqual({ status: "limited" });
    expect(await findInvitation(first.token!, now)).not.toBeNull();
    // Nästa kvart går det igen. Då slutar den första att gälla.
    const second = await requestReset(c.email, new Date(now.getTime() + 16 * 60_000), { force: true });
    expect(second.status).toBe("sent");
    expect(await findInvitation(first.token!, now)).toBeNull();

    // Mejlen står i loggen på enheten, med ämnet men aldrig länken. Länken står inte i ändringsloggen heller.
    const mails = await withUnit(c.unitId, () => prisma.emailLog.findMany({ where: { key: { startsWith: "reset:" } } }));
    expect(mails.map((m) => [m.to, m.subject, m.status])).toEqual([[c.email, "Nytt lösenord till QMS", "SKIPPED"], [c.email, "Nytt lösenord till QMS", "SKIPPED"]]);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Invitation" } }));
    expect(log.length).toBeGreaterThan(0);
    expect(JSON.stringify(log)).not.toContain(first.token!);
    expect(JSON.stringify(log)).not.toContain(second.token!);
    expect(log.at(-1)!.actorName).toBe("System");
  });

  it("inget skickas till demon, ett avslutat företag, en avstängd användare eller en läslänk", async () => {
    const now = new Date();
    const demo = await unscoped(() => prisma.account.findFirst({ where: { company: { isDemo: true } }, select: { email: true } }));
    if (demo) expect(await requestReset(demo.email, now, { force: true })).toEqual({ status: "none" });

    const closed = await company("Glomt2");
    expect(await setCompanyStatus(actor, closed.companyId, { status: "CLOSED", activeUntil: null, note: "" })).toBe(true);
    expect(await requestReset(closed.email, now, { force: true })).toEqual({ status: "none" });

    const c = await company("Glomt3");
    const added = await addPerson(actor, c.unitId, { name: "Kim", email: `kim-glomt-${stamp}@test.invalid`, role: "STAFF" });
    if (!added.ok) throw new Error(added.error);
    // Kim har inte valt något lösenord än: då blir det en vanlig inbjudan, inte ett byte.
    const invite = await requestReset(`kim-glomt-${stamp}@test.invalid`, now, { force: true });
    expect(invite.status).toBe("sent");
    expect(await findInvitation(invite.token!, now)).toMatchObject({ reset: false });
    // Avstängd: inget skickas.
    await withUnit(c.unitId, () => audited(actor, (db) => db.user.update({ where: { id: added.userId }, data: { active: false } })));
    expect(await requestReset(`kim-glomt-${stamp}@test.invalid`, new Date(now.getTime() + 20 * 60_000), { force: true })).toEqual({ status: "none" });
    // En vanlig inbjudan gäller fortfarande i sju dagar.
    const admin = await withUnit(c.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
    const week = await withUnit(c.unitId, () => audited(actor, (db) => createInvitation(db, admin.id, now)));
    expect((await findInvitation(week, now))!.expiresAt.getTime() - now.getTime()).toBe(7 * 86_400_000);
  });
});

describe("taket för mejl om nytt lösenord", () => {
  it("efter trettio mejl på en timme, för alla konton tillsammans, skickas inga fler, och ägaren får ett larm", async () => {
    const c = await company("Glomt4");
    // En egen tidpunkt för varje körning, långt fram: testerna delar databas, och raderna ligger kvar.
    const now = new Date(stamp + 5 * 365 * 86_400_000);
    // Trettio mejl har redan gått den här timmen, till andra konton.
    await withUnit(c.unitId, () => prisma.emailLog.createMany({ data: Array.from({ length: RESET_MAX_PER_HOUR }, (_, n) => ({ key: `reset:annat-${stamp}-${n}:1`, to: `annan-${n}@test.invalid`, subject: "Nytt lösenord till QMS", status: "SENT", createdAt: new Date(now.getTime() - 60_000) })) }));
    const before = await unscoped(() => prisma.errorEvent.count({ where: { place: "/login/forgot" } }));
    expect(await requestReset(c.email, now, { force: true })).toEqual({ status: "limited" });
    expect(await withUnit(c.unitId, () => prisma.invitation.count({ where: { reset: true } }))).toBe(0);
    expect(await unscoped(() => prisma.errorEvent.count({ where: { place: "/login/forgot" } }))).toBeGreaterThanOrEqual(Math.max(before, 1));
    // En timme senare går det igen.
    expect((await requestReset(c.email, new Date(now.getTime() + 3_700_000), { force: true })).status).toBe("sent");
    await unscoped(() => prisma.errorEvent.deleteMany({ where: { place: "/login/forgot" } }));
  });
});

describe("leverantörens uppgifter", () => {
  it("sparas i en enda rad, och villkoren kan inte fastställas utan namn och e-post", async () => {
    const before = await getProvider();
    try {
      expect(await saveProvider({ name: "", orgNo: "", email: "", phone: "", address: "", legalOn: true })).toBe("incomplete");
      expect(await saveProvider({ name: "Provbolaget AB", orgNo: "556000-0000", email: "support@provbolaget.invalid", phone: "", address: "Storgatan 1", legalOn: true })).toBe("ok");
      expect(await getProvider()).toEqual({ name: "Provbolaget AB", orgNo: "556000-0000", email: "support@provbolaget.invalid", phone: "", address: "Storgatan 1", legalOn: true });
      expect(await saveProvider({ ...(await getProvider()), legalOn: false, phone: "090-12 34 56" })).toBe("ok");
      expect(await unscoped(() => prisma.providerInfo.count())).toBe(1);
      expect((await getProvider()).phone).toBe("090-12 34 56");
    } finally {
      await saveProvider(before);
    }
  });
});
