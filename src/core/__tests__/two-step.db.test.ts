import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { codeAt, counterAt } from "../totp";
import { beginSetup, cancelSetup, checkCode, codesLeft, confirmSetup, pendingSecret, renewCodes, turnOff, twoStepAvailable } from "../two-step";
import { auditWords } from "../../modules/audit-words";
import { setUpCompany } from "../../packs/setup";

// Tvåstegsinloggningen mot databasen (docs/sakerhet.md): slå på, koder från appen, reservkoder, stäng av och
// ändringsloggen. Körs med `npm run test:db`.
process.env.TWO_STEP_KEY = "en-nyckel-bara-for-testerna-0123456789";
const stamp = Date.now();

async function company(name: string) {
  const email = `${name.toLowerCase()}-${stamp}@test.invalid`;
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const account = await prisma.account.findUniqueOrThrow({ where: { email } });
  const actor: Actor = { id: null, name: "Rut", email };
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  return { ...made, email, accountId: account.id, run };
}

describe("tvåstegsinloggning", () => {
  it("slås på först när appen ger rätt kod, och hemligheten sparas krypterad", async () => {
    expect(twoStepAvailable()).toBe(true);
    const c = await company("Steg1");
    expect(await pendingSecret(c.accountId)).toBeNull();
    await beginSetup(c.accountId);
    const secret = (await pendingSecret(c.accountId))!;
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const stored = await prisma.twoStepSecret.findUniqueOrThrow({ where: { accountId: c.accountId } });
    expect(stored.secret).not.toContain(secret);
    // Innan den är bekräftad gäller den inte vid inloggning.
    const now = Date.now();
    expect(await checkCode(c.accountId, codeAt(secret, now), now)).toBeNull();
    expect(await c.run((db) => confirmSetup(db, c.accountId, "000000", now))).toBeNull();
    expect((await prisma.account.findUniqueOrThrow({ where: { id: c.accountId } })).twoStepAt).toBeNull();

    const codes = (await c.run((db) => confirmSetup(db, c.accountId, codeAt(secret, now), now)))!;
    expect(codes).toHaveLength(10);
    expect((await prisma.account.findUniqueOrThrow({ where: { id: c.accountId } })).twoStepAt).not.toBeNull();
    expect(await pendingSecret(c.accountId)).toBeNull();
    // Reservkoderna sparas bara som avtryck.
    const rows = await prisma.twoStepCode.findMany({ where: { accountId: c.accountId } });
    expect(rows).toHaveLength(10);
    for (const r of rows) expect(codes.some((code) => r.codeHash.includes(code.replace("-", "")))).toBe(false);
    // Att börja om går inte när det redan är påslaget.
    await beginSetup(c.accountId);
    await cancelSetup(c.accountId);
    expect((await prisma.twoStepSecret.findUniqueOrThrow({ where: { accountId: c.accountId } })).secret).toBe(stored.secret);

    // Koden som bekräftade går inte att logga in med, men nästa gör det, en gång.
    expect(await checkCode(c.accountId, codeAt(secret, now), now)).toBeNull();
    const next = now + 30_000;
    expect(await checkCode(c.accountId, "123456", next)).toBeNull();
    expect(await checkCode(c.accountId, codeAt(secret, next), next)).toBe("app");
    expect(await checkCode(c.accountId, codeAt(secret, next), next)).toBeNull();
    expect((await prisma.twoStepSecret.findUniqueOrThrow({ where: { accountId: c.accountId } })).lastCounter).toBe(counterAt(next));

    // En reservkod fungerar en gång, med eller utan bindestreck, och bara för rätt person.
    const other = await company("Steg2");
    expect(await checkCode(other.accountId, codes[0]!)).toBeNull();
    expect(await checkCode(c.accountId, codes[0]!.toLowerCase().replace("-", " "))).toBe("backup");
    expect(await checkCode(c.accountId, codes[0]!)).toBeNull();
    expect(await codesLeft(c.accountId)).toBe(9);
    // Nya reservkoder: de gamla slutar gälla.
    const fresh = await c.run((db) => renewCodes(db, c.accountId));
    expect(await checkCode(c.accountId, codes[1]!)).toBeNull();
    expect(await codesLeft(c.accountId)).toBe(10);
    expect(await checkCode(c.accountId, fresh[0]!)).toBe("backup");

    // Stäng av: allt tas bort, och koderna gäller inte längre.
    await prisma.trustedDevice.create({ data: { id: `enhet-${stamp}`, accountId: c.accountId, expiresAt: new Date(Date.now() + 86_400_000) } });
    await c.run((db) => turnOff(db, c.accountId));
    expect((await prisma.account.findUniqueOrThrow({ where: { id: c.accountId } })).twoStepAt).toBeNull();
    expect(await prisma.twoStepSecret.count({ where: { accountId: c.accountId } })).toBe(0);
    expect(await prisma.twoStepCode.count({ where: { accountId: c.accountId } })).toBe(0);
    expect(await prisma.trustedDevice.count({ where: { accountId: c.accountId } })).toBe(0);
    expect(await checkCode(c.accountId, fresh[1]!)).toBeNull();

    // Ändringsloggen säger att det slogs på och stängdes av, utan hemligheter.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Account", operation: "UPDATE" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title)).toEqual([`${c.email} slog på tvåstegsinloggning`, `Tvåstegsinloggningen stängdes av för ${c.email}`]);
    expect(JSON.stringify(log)).not.toContain(secret);
  });

  it("utan nyckeln går det inte att slå på, och en hemlighet går inte att läsa med en annan nyckel", async () => {
    const c = await company("Steg3");
    await beginSetup(c.accountId);
    expect(await pendingSecret(c.accountId)).not.toBeNull();
    const key = process.env.TWO_STEP_KEY;
    process.env.TWO_STEP_KEY = "en-helt-annan-nyckel-9876543210-abcdef";
    expect(await pendingSecret(c.accountId)).toBeNull();
    process.env.TWO_STEP_KEY = "for-kort";
    expect(twoStepAvailable()).toBe(false);
    await expect(beginSetup((await company("Steg4")).accountId)).rejects.toThrow();
    process.env.TWO_STEP_KEY = key;
  });
});
