/**
 * Det modulen lägger in när den slås på, och demons dokument. Ligger för sig, utan något som bara går att
 * köra i appen, så att prisma/seed.ts kan använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import type { Lang } from "@/core/i18n";
import type { DocumentsContent } from "./content";
import { DEFAULTS } from "./messages";

/**
 * Ett nytt företag börjar med förslag på områden och typer: paketets, eller modulens egna när paketet
 * inte har några. Finns det redan något rörs inget.
 */
export async function onEnable(db: Db, lang: Lang, content?: unknown): Promise<void> {
  const pack = content as DocumentsContent | undefined;
  const areas = pack?.areas.map((t) => t[lang]) ?? DEFAULTS[lang].areas;
  const types = pack?.types.map((t) => t[lang]) ?? DEFAULTS[lang].types;
  if ((await db.documentArea.count()) === 0) for (const name of areas) await db.documentArea.create({ data: { name } });
  if ((await db.documentType.count()) === 0) for (const name of types) await db.documentType.create({ data: { name } });
}

/** Demons dokument: två försenade, ett snart och några planerade, och ett med en ersatt version. */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  await onEnable(db, "sv");
  const area = Object.fromEntries((await db.documentArea.findMany()).map((a) => [a.name, a.id]));
  const type = Object.fromEntries((await db.documentType.findMany()).map((t) => [t.name, t.id]));
  const today = todayIso(now);
  // `review` är dagar från i dag till granskningen; versionen signerades 12 månader före det.
  const docs: { code: string; title: string; area: string; type: string; owner: keyof typeof people; location: string; version: string; review: number; previous?: boolean }[] = [
    { code: "RUT-012", title: "Kalibrering av mätverktyg", area: "Kvalitet", type: "Rutin", owner: "admin", location: "Kvalitet / Rutiner", version: "3", review: -12, previous: true },
    { code: "RUT-004", title: "Hantering av avvikelser", area: "Kvalitet", type: "Rutin", owner: "admin", location: "Kvalitet / Rutiner", version: "2", review: -5 },
    { code: "INS-031", title: "Svetsning av fästen", area: "Kvalitet", type: "Instruktion", owner: "staff", location: "Verkstad / Instruktioner", version: "4", review: 9 },
    { code: "POL-001", title: "Kvalitetspolicy", area: "Kvalitet", type: "Policy", owner: "admin", location: "Ledning", version: "6", review: 32 },
    { code: "POL-002", title: "Arbetsmiljöpolicy", area: "Arbetsmiljö", type: "Policy", owner: "safety", location: "Ledning", version: "2", review: 120 },
    { code: "BLA-007", title: "Egenkontroll vid leverans", area: "Kvalitet", type: "Blankett", owner: "staff", location: "Verkstad / Blanketter", version: "1", review: 240 },
  ];
  const shift = (days: number) => new Date(fromIso(today).getTime() + days * 86_400_000).toISOString().slice(0, 10);
  for (const d of docs) {
    const doc = await db.document.create({ data: { code: d.code, title: d.title, areaId: area[d.area]!, typeId: type[d.type]!, ownerId: people[d.owner], location: d.location } });
    const reviewAt = shift(d.review);
    const signedAt = addMonths(reviewAt, -12);
    if (d.previous) {
      const before = addMonths(signedAt, -12);
      await db.documentVersion.create({ data: { documentId: doc.id, version: String(Number(d.version) - 1), signedAt: fromIso(before), validMonths: 12, reviewAt: fromIso(signedAt), obsoleteAt: fromIso(signedAt), createdById: people.admin } });
    }
    const current = await db.documentVersion.create({ data: { documentId: doc.id, version: d.version, signedAt: fromIso(signedAt), validMonths: 12, reviewAt: fromIso(reviewAt), createdById: people.admin } });
    // Arbetsmiljöpolicyn ska kvitteras: två har gjort det själva, en är inskriven och en återstår.
    if (d.code === "POL-002") {
      await db.document.update({ where: { id: doc.id }, data: { mustRead: true } });
      const label = `${d.code} v${d.version}`;
      const users = await db.user.findMany({ where: { id: { in: [people.admin, people.safety] } }, select: { id: true, name: true } });
      for (const u of users) await db.documentAck.create({ data: { versionId: current.id, label, userId: u.id, name: u.name, how: "app", createdAt: fromIso(shift(-20)) } });
      await db.documentAck.create({ data: { versionId: current.id, label, name: "Sara Sommarvikarie", how: "paper", addedByName: users.find((u) => u.id === people.admin)?.name ?? "", createdAt: fromIso(shift(-18)) } });
    }
  }
}
