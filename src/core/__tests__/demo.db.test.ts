import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../db";
import { addDemoRequest, createDemoLink, deleteDemoRequest, listDemoRequests, openDemoLink } from "../demo-request-store";
import { DEMO_LINK_DAYS, MAX_REQUESTS_PER_HOUR } from "../demo-requests";
import { hashToken } from "../tokens";

// Anmälningarna till demon och de personliga länkarna. Körs med `npm run test:db`.
const stamp = Date.now();
const mail = (n: number | string) => `demo-${stamp}-${n}@test.invalid`;
const mine = { email: { startsWith: `demo-${stamp}-` } };

afterAll(async () => {
  await prisma.demoRequest.deleteMany({ where: mine });
  await prisma.$disconnect();
});

describe("anmälan till demon", () => {
  it("sparas en gång per e-post och dygn", async () => {
    const data = { name: "Kim Ek", company: "Lindens Mekaniska", email: mail("a") };
    expect(await addDemoRequest(data, { language: "SV", limit: true })).toBe("ok");
    expect(await addDemoRequest(data, { language: "SV", limit: true })).toBe("ok");
    expect(await prisma.demoRequest.count({ where: { email: data.email } })).toBe(1);
    // Ett dygn senare räknas den som en ny anmälan.
    expect(await addDemoRequest(data, { language: "EN", limit: true }, new Date(Date.now() + 25 * 3_600_000))).toBe("ok");
    expect(await prisma.demoRequest.count({ where: { email: data.email } })).toBe(2);
  });

  it("stoppas när det kommer orimligt många på en timme, men inte för ägaren", async () => {
    const before = await prisma.demoRequest.count({ where: { createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    for (let i = before; i < MAX_REQUESTS_PER_HOUR; i++) await prisma.demoRequest.create({ data: { name: "Fyllnad", company: "Test", email: mail(`f${i}`) } });
    expect(await addDemoRequest({ name: "En till", company: "Test", email: mail("over") }, { language: "SV", limit: true })).toBe("busy");
    expect(await prisma.demoRequest.count({ where: { email: mail("over") } })).toBe(0);
    expect(await addDemoRequest({ name: "Från ägaren", company: "Test", email: mail("owner") }, { language: "SV", limit: false })).toBe("ok");
    expect(await prisma.demoRequest.count({ where: { email: mail("owner") } })).toBe(1);
  });
});

describe("den personliga demolänken", () => {
  it("gäller i fjorton dagar, räknar besöken och sparas bara som hash", async () => {
    const now = new Date();
    const request = await prisma.demoRequest.create({ data: { name: "Lo Berg", company: "Bergs Plåt", email: mail("link") } });
    expect(await openDemoLink("finns-inte")).toBe(false);
    const link = await createDemoLink(request.id, now);
    expect(link).toMatchObject({ name: "Lo Berg", email: mail("link"), language: "SV" });
    const saved = await prisma.demoRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(saved.tokenHash).toBe(hashToken(link!.token));
    expect(JSON.stringify(saved)).not.toContain(link!.token);
    expect(saved.expiresAt!.getTime() - now.getTime()).toBe(DEMO_LINK_DAYS * 86_400_000);

    expect(await openDemoLink(link!.token, now)).toBe(true);
    expect(await openDemoLink(link!.token, new Date(now.getTime() + 13 * 86_400_000))).toBe(true);
    expect(await openDemoLink(link!.token, new Date(now.getTime() + 15 * 86_400_000))).toBe(false);
    expect((await prisma.demoRequest.findUniqueOrThrow({ where: { id: request.id } })).uses).toBe(2);
    expect((await listDemoRequests()).find((r) => r.id === request.id)).toMatchObject({ uses: 2, company: "Bergs Plåt" });

    // En ny länk gör den gamla ogiltig, och en borttagen anmälan tar länken med sig.
    const second = await createDemoLink(request.id, now);
    expect(await openDemoLink(link!.token, now)).toBe(false);
    expect(await openDemoLink(second!.token, now)).toBe(true);
    await deleteDemoRequest(request.id);
    expect(await openDemoLink(second!.token, now)).toBe(false);
    expect(await createDemoLink(request.id, now)).toBeNull();
  });
});
