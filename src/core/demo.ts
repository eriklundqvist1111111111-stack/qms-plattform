/**
 * Demoföretagen: påhittade, ett per branschpaket, och återställs vid varje bygge (prisma/seed.ts). Ingen kan
 * logga in med lösenord; demon öppnas med en personlig länk (docs/demo.md). Rör aldrig ett riktigt företag.
 */
import type { UserRole } from "@prisma/client";
import { audited, type Actor, type Db } from "./audit";
import { hashPassword } from "./password";
import { withUnit } from "./scope";
import { newToken } from "./tokens";

export const DEMO_ACTOR: Actor = { id: null, name: "Demo", email: null };

/**
 * Demoföretagen, ett per branschpaket. `key` står i adressen (/demo/<nyckel>?pack=kitchen), och `mail` skiljer
 * demonas inloggningar åt: en e-postadress kan bara höra till ett företag. Verkstaden är den första, och den
 * som öppnas utan val.
 */
export const DEMOS = [
  { key: "general", pack: "general", name: "Lindqvist Mekaniska", unit: "Verkstaden", mail: "demo.invalid" },
  { key: "kitchen", pack: "kitchen", name: "Bistro Hamnen", unit: "Köket", mail: "kok.demo.invalid" },
  { key: "preschool", pack: "preschool", name: "Förskolan Solrosen", unit: "Förskolan", mail: "forskola.demo.invalid" },
] as const;
export type DemoKey = (typeof DEMOS)[number]["key"];
export type DemoInfo = (typeof DEMOS)[number];

export function demoOf(key: string | null | undefined): DemoInfo {
  return DEMOS.find((d) => d.key === key) ?? DEMOS[0];
}

/** Demoföretaget som ett paket hör till (för raden som byter demo). */
export function demoForPack(pack: string): DemoInfo {
  return DEMOS.find((d) => d.pack === pack) ?? DEMOS[0];
}

/** Personens e-post i ett demoföretag: samma namn i alla tre, men olika adresser. */
export function demoEmail(person: DemoPerson, demo: DemoInfo = DEMOS[0]): string {
  return `${DEMO_PEOPLE[person].email.split("@")[0]}@${demo.mail}`;
}

/** Demons personer, en per roll. Nyckeln används i /demo?role=… */
export const DEMO_PEOPLE = {
  admin: { name: "Anna Ek", email: "anna@demo.invalid", role: "ADMIN" },
  staff: { name: "Johan Berg", email: "johan@demo.invalid", role: "STAFF" },
  safety: { name: "Lena Holm", email: "lena@demo.invalid", role: "SAFETY_REP" },
  reader: { name: "Rut Sand", email: "rut@demo.invalid", role: "READER" },
} as const satisfies Record<string, { name: string; email: string; role: UserRole }>;

export type DemoPerson = keyof typeof DEMO_PEOPLE;

function days(now: Date, n: number): Date {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

export type DemoIds = { unitId: string; companyId: string; people: Record<DemoPerson, string>; now: Date };
/** En åtgärd i demons handlingsplan. `due` är dagar från i dag, och `done` gör den klar för så många dagar sedan. */
export type DemoAction = { title: string; why?: string; who?: DemoPerson; due?: number; priority?: number; done?: number; comment?: string };

/**
 * Återställer demon. `modules` är modulerna som ska vara påslagna, `pack` företagets branschpaket, och
 * `seed` lägger in modulernas egna exempel och guidens svar i samma ändring (grunden känner inte till
 * modulerna eller paketen: prisma/seed.ts skickar in dem).
 */
export async function resetDemo(opts: { now?: Date; modules?: string[]; pack?: string; demo?: DemoKey; actions?: DemoAction[]; seed?: (db: Db, ids: DemoIds) => Promise<void> } = {}): Promise<void> {
  const now = opts.now ?? new Date();
  const demo = demoOf(opts.demo);
  const emails = (Object.keys(DEMO_PEOPLE) as DemoPerson[]).map((p) => demoEmail(p, demo));
  // Ingen kan logga in med lösenord: demon öppnas med en personlig länk (docs/demo.md).
  const passwordHash = await hashPassword(newToken());
  // Allt görs i en enda ändring: går något fel när den nya demon läggs in ligger den gamla kvar orörd.
  // Mot en databas långt bort tar det en stund, därav den långa tiden.
  await audited(
    DEMO_ACTOR,
    async (db) => {
      // Tar bort den gamla demon. Allt som hör till den försvinner med den, även dess ändringslogg. Demon
      // känns igen på sina inloggningar, så att den hittas även om någon har bytt namn på företaget.
      // En tom demo utan inloggningar är en rest av ett avbrutet bygge från tiden före en enda ändring.
      await db.company.deleteMany({ where: { isDemo: true, OR: [{ accounts: { some: { email: { in: emails } } } }, { name: demo.name, accounts: { none: {} } }] } });
      const company = await db.company.create({ data: { name: demo.name, isDemo: true, modules: opts.modules ?? [], pack: opts.pack ?? demo.pack } });
      const unit = await db.unit.create({ data: { name: demo.unit, companyId: company.id } });
      await withUnit(unit.id, () => fill(db, { unitId: unit.id, companyId: company.id, now, passwordHash, seed: opts.seed, demo, actions: opts.actions }));
    },
    120_000,
  );
}

/** Demons personer, åtgärder och modulernas exempel. Körs i demons ändring, inom dess enhet. */
async function fill(db: Db, { unitId, companyId, now, passwordHash, seed, demo, actions }: { unitId: string; companyId: string; now: Date; passwordHash: string; seed?: (db: Db, ids: DemoIds) => Promise<void>; demo: DemoInfo; actions?: DemoAction[] }): Promise<void> {
  const id = {} as Record<DemoPerson, string>;
  for (const key of Object.keys(DEMO_PEOPLE) as DemoPerson[]) {
    const p = DEMO_PEOPLE[key];
    const account = await db.account.create({ data: { companyId, email: demoEmail(key, demo), passwordHash } });
    id[key] = (await db.user.create({ data: { accountId: account.id, name: p.name, role: p.role } })).id;
  }
  // Ett demoföretag med egna åtgärder (köket, förskolan) får dem i stället för verkstadens.
  if (actions) {
    for (const a of actions) {
      const done = a.done === undefined ? {} : { doneAt: days(now, -a.done), doneById: a.who ? id[a.who] : id.admin, doneComment: a.comment ?? null };
      await db.action.create({ data: { title: a.title, why: a.why ?? null, responsibleId: a.who ? id[a.who] : null, dueDate: a.due === undefined ? null : days(now, a.due), priority: a.priority ?? 2, ...done } });
    }
    await seed?.(db, { unitId, companyId, people: id, now });
    return;
  }
  // En försenad åtgärd, några på gång och ett par klara, så att översikten och handlingsplanen visar något.
  const open: { title: string; why?: string; who?: DemoPerson; due?: number; priority?: number }[] = [
    { title: "Byt ut den trasiga stegen i lagret", why: "Den är avspärrad men står kvar.", who: "staff", due: -5, priority: 1 },
    { title: "Boka årlig service av brandsläckarna", who: "admin", due: 9 },
    { title: "Gå igenom introduktionen med den nya medarbetaren", who: "staff", due: 16 },
    { title: "Beställ nya skyddsglasögon", who: "safety", due: 23 },
    { title: "Se över rutinen för reklamationer", who: "admin", due: 41 },
    { title: "Sätt upp en ny första hjälpen-tavla i verkstaden", priority: 3 },
  ];
  for (const a of open) {
    await db.action.create({ data: { title: a.title, why: a.why ?? null, responsibleId: a.who ? id[a.who] : null, dueDate: a.due === undefined ? null : days(now, a.due), priority: a.priority ?? 2 } });
  }
  await db.action.create({ data: { title: "Märk upp kemikalieskåpet", responsibleId: id.staff, dueDate: days(now, -8), doneAt: days(now, -6), doneById: id.staff, doneComment: "Nya etiketter på alla hyllor." } });
  await db.action.create({ data: { title: "Laga belysningen vid lastkajen", responsibleId: id.admin, dueDate: days(now, -18), doneAt: days(now, -20), doneById: id.admin } });
  await seed?.(db, { unitId, companyId, people: id, now });
}
