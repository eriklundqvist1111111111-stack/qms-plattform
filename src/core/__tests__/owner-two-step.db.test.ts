import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db";
import { beginOwnerSetup, cancelOwnerSetup, checkOwnerCode, confirmOwnerSetup, ownerCodesLeft, ownerTwoStepOn, pendingOwnerSecret, renewOwnerCodes, turnOffOwnerTwoStep } from "../owner-two-step";
import { codeAt } from "../totp";

// Ägarsidans andra steg mot databasen (docs/sakerhet.md). Det finns bara en ägarsida, så testet städar före och
// efter sig. Körs med `npm run test:db`.
process.env.TWO_STEP_KEY = "en-nyckel-bara-for-testerna-0123456789";
const clear = () => prisma.$transaction([prisma.ownerTwoStep.deleteMany({}), prisma.ownerCode.deleteMany({}), prisma.ownerPass.deleteMany({})]);
beforeAll(clear);
afterAll(clear);

describe("ägarsidans andra steg", () => {
  it("slås på med en kod från appen, och stängs av helt", async () => {
    expect(await ownerTwoStepOn()).toBe(false);
    expect(await pendingOwnerSecret()).toBeNull();
    await beginOwnerSetup();
    const first = (await pendingOwnerSecret())!;
    // Att avbryta tar bort hemligheten, och att börja om ger en ny.
    await cancelOwnerSetup();
    expect(await pendingOwnerSecret()).toBeNull();
    await beginOwnerSetup();
    const secret = (await pendingOwnerSecret())!;
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(secret).not.toBe(first);
    expect((await prisma.ownerTwoStep.findFirstOrThrow()).secret).not.toContain(secret);

    const now = Date.now();
    // Innan det är bekräftat gäller inga koder, och fel kod slår inte på.
    expect(await checkOwnerCode(codeAt(secret, now), now)).toBeNull();
    expect(await confirmOwnerSetup("000000", now)).toBeNull();
    expect(await ownerTwoStepOn()).toBe(false);
    const codes = (await confirmOwnerSetup(codeAt(secret, now), now))!;
    expect(codes).toHaveLength(10);
    expect(await ownerTwoStepOn()).toBe(true);
    expect(await pendingOwnerSecret()).toBeNull();
    // Påslaget: att börja om eller avbryta ändrar ingenting.
    await beginOwnerSetup();
    await cancelOwnerSetup();
    expect(await ownerTwoStepOn()).toBe(true);

    // Koden som bekräftade är förbrukad. Nästa fungerar en gång.
    expect(await checkOwnerCode(codeAt(secret, now), now)).toBeNull();
    const next = now + 30_000;
    expect(await checkOwnerCode(codeAt(secret, next), next)).toBe("app");
    expect(await checkOwnerCode(codeAt(secret, next), next)).toBeNull();
    // Reservkoder: en gång var, och nya gör de gamla ogiltiga.
    expect(await checkOwnerCode(codes[0]!.toLowerCase())).toBe("backup");
    expect(await checkOwnerCode(codes[0]!)).toBeNull();
    expect(await ownerCodesLeft()).toBe(9);
    const fresh = await renewOwnerCodes();
    expect(await checkOwnerCode(codes[1]!)).toBeNull();
    expect(await ownerCodesLeft()).toBe(10);
    expect(await checkOwnerCode(fresh[0]!)).toBe("backup");

    await prisma.ownerPass.create({ data: { id: "prov", expiresAt: new Date(Date.now() + 3_600_000) } });
    await turnOffOwnerTwoStep();
    expect(await ownerTwoStepOn()).toBe(false);
    expect(await prisma.ownerCode.count()).toBe(0);
    expect(await prisma.ownerPass.count()).toBe(0);
    expect(await checkOwnerCode(fresh[1]!)).toBeNull();
  });
});
