import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCompany } from "../accounts";
import { audited, SYSTEM, type Actor } from "../audit";
import { verifyAudit } from "../audit-store";
import { prisma } from "../db";
import { AUDITED_MODELS } from "../scoped-models";
import { withUnit } from "../scope";

// Ändringsloggen skrivs av databasen och kan inte ändras. Körs med `npm run test:db`.
const stamp = Date.now();
let demo = { companyId: "", unitId: "" };
let real = { companyId: "", unitId: "" };
const kim: Actor = { id: null, name: "Kim Test", email: "kim@test.invalid" };

type Row = { seq: number; tableName: string; operation: string; actorName: string; unitId: string | null; oldData: unknown; newData: unknown; context: unknown };
const logFor = (companyId: string) => prisma.$queryRaw<Row[]>`
  SELECT seq, "tableName", operation, "actorName", "unitId", "oldData", "newData", context FROM "AuditLog" WHERE "companyId" = ${companyId} ORDER BY seq`;

beforeAll(async () => {
  const d = await createCompany(SYSTEM, `Audit demo ${stamp}`, "Demoenheten", { isDemo: true });
  demo = { companyId: d.company.id, unitId: d.unit.id };
  const r = await createCompany(SYSTEM, `Audit real ${stamp}`, "Riktiga enheten");
  real = { companyId: r.company.id, unitId: r.unit.id };
});

afterAll(async () => {
  await audited(SYSTEM, (db) => db.company.deleteMany({ where: { id: demo.companyId } }));
  await prisma.$disconnect();
});

describe("ändringsloggen", () => {
  it("alla tabeller med företagets data har triggern, och bara de", async () => {
    const rows = await prisma.$queryRaw<{ table: string }[]>`
      SELECT c.relname AS "table" FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE t.tgname = 'audit' AND NOT t.tgisinternal`;
    expect(rows.map((r) => r.table).sort()).toEqual([...AUDITED_MODELS].sort());
  });

  it("en ändring utan namn stoppas av databasen", async () => {
    await expect(withUnit(demo.unitId, () => prisma.action.create({ data: { title: "Utan namn" } }))).rejects.toThrow(/who makes it/);
    await expect(prisma.company.update({ where: { id: demo.companyId }, data: { name: "Utan namn" } })).rejects.toThrow(/who makes it/);
    expect(await withUnit(demo.unitId, () => prisma.action.count({ where: { title: "Utan namn" } }))).toBe(0);
  });

  it("varje ändring loggas med vem, enheten, före och efter", async () => {
    await withUnit(demo.unitId, () =>
      audited(kim, async (db) => {
        const account = await db.account.create({ data: { companyId: demo.companyId, email: `person-${stamp}@test.invalid`, passwordHash: "" } });
        const user = await db.user.create({ data: { accountId: account.id, name: "Per Person", role: "STAFF" } });
        const action = await db.action.create({ data: { title: "Första", responsibleId: user.id } });
        await db.action.updateMany({ where: { id: action.id }, data: { title: "Andra" } });
        await db.action.deleteMany({ where: { id: action.id } });
      }),
    );
    const log = await logFor(demo.companyId);
    const update = log.find((l) => l.tableName === "Action" && l.operation === "UPDATE");
    expect(update?.actorName).toBe("Kim Test");
    expect(update?.unitId).toBe(demo.unitId);
    expect((update?.oldData as { title: string }).title).toBe("Första");
    expect((update?.newData as { title: string }).title).toBe("Andra");
    expect((update?.context as { responsible: string }).responsible).toBe("Per Person");
    expect(log.some((l) => l.tableName === "Action" && l.operation === "DELETE")).toBe(true);
    // Företaget och inloggningen gäller hela företaget, enheten och användaren gäller enheten.
    expect(log.find((l) => l.tableName === "Company")?.unitId).toBeNull();
    expect(log.find((l) => l.tableName === "Account")?.unitId).toBeNull();
    expect(log.find((l) => l.tableName === "Unit")?.unitId).toBe(demo.unitId);
    expect(log.find((l) => l.tableName === "User")?.unitId).toBe(demo.unitId);
    expect(log.map((l) => l.seq)).toEqual(log.map((_, i) => i + 1));
  });

  it("en ändring som inte ändrar något loggas inte", async () => {
    const before = (await logFor(demo.companyId)).length;
    await audited(kim, (db) => db.company.update({ where: { id: demo.companyId }, data: { name: `Audit demo ${stamp}` } }));
    expect((await logFor(demo.companyId)).length).toBe(before);
  });

  it("lösenordet och inbjudans nyckel loggas aldrig, bara att lösenordet ändrades", async () => {
    await withUnit(demo.unitId, () =>
      audited(kim, async (db) => {
        const account = await db.account.create({ data: { companyId: demo.companyId, email: `hemlig-${stamp}@test.invalid`, passwordHash: "secret-hash-1" } });
        await db.account.update({ where: { id: account.id }, data: { passwordHash: "secret-hash-2" } });
        const user = await db.user.create({ data: { accountId: account.id, name: "Hemlig" } });
        await db.invitation.create({ data: { userId: user.id, tokenHash: `secret-token-${stamp}`, expiresAt: new Date(Date.now() + 86_400_000) } });
      }),
    );
    const text = JSON.stringify(await logFor(demo.companyId));
    expect(text).not.toContain("secret-hash");
    expect(text).not.toContain("secret-token");
    expect(text).toContain('"password": "changed"'.replace(": ", ":"));
  });

  it("loggen kan inte ändras, tas bort eller tömmas", async () => {
    await expect(prisma.$executeRaw`UPDATE "AuditLog" SET "actorName" = 'Någon annan' WHERE "companyId" = ${real.companyId}`).rejects.toThrow(/cannot be changed/);
    await expect(prisma.$executeRaw`DELETE FROM "AuditLog" WHERE "companyId" = ${real.companyId}`).rejects.toThrow(/cannot be changed/);
    await expect(prisma.$executeRawUnsafe(`TRUNCATE "AuditLog"`)).rejects.toThrow(/cannot be emptied/);
  });

  it("ett riktigt företag och dess enheter kan inte tas bort", async () => {
    await expect(audited(SYSTEM, (db) => db.company.deleteMany({ where: { id: real.companyId } }))).rejects.toThrow(/cannot be changed/);
    await expect(audited(SYSTEM, (db) => db.unit.deleteMany({ where: { id: real.unitId } }))).rejects.toThrow(/cannot be deleted/);
    expect(await prisma.unit.count({ where: { id: real.unitId } })).toBe(1);
  });

  it("kontrollen hittar en rad som har ändrats utanför appen", async () => {
    const whole = await verifyAudit(demo.companyId);
    expect(whole.brokenSeq).toBeNull();
    expect(whole.entries).toBeGreaterThan(5);
    expect(whole.lastHash).toMatch(/^[0-9a-f]{64}$/);
    // Bara den som äger databasen kan stänga av skyddet. Gör den det och ändrar syns det ändå.
    await prisma.$executeRawUnsafe(`ALTER TABLE "AuditLog" DISABLE TRIGGER protect`);
    try {
      await prisma.$executeRaw`UPDATE "AuditLog" SET "actorName" = 'Någon annan' WHERE "companyId" = ${demo.companyId} AND seq = 3`;
    } finally {
      await prisma.$executeRawUnsafe(`ALTER TABLE "AuditLog" ENABLE TRIGGER protect`);
    }
    expect((await verifyAudit(demo.companyId)).brokenSeq).toBe(3);
    expect((await verifyAudit(real.companyId)).brokenSeq).toBeNull();
  });
});
