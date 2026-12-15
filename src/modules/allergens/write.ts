/**
 * Sparar i allergenlistan: rätterna och kontrollen. Körs i en ändring (`asUser`) för enheten. Ligger för
 * sig, utan något som bara går att köra i appen.
 */
import type { Db } from "@/core/audit";
import { newPlaceCode } from "@/core/places";
import { allergensOf } from "./list";
import { MAX_DISHES, type DishInput } from "./rules";

/** Enhetens lista. Den läggs upp första gången den behövs, med gästernas kod. */
export async function ensureList(db: Db): Promise<{ id: string; code: string; reviewedAt: Date | null; changedAt: Date | null }> {
  return (await db.allergenList.findFirst({ select: { id: true, code: true, reviewedAt: true, changedAt: true } })) ?? (await db.allergenList.create({ data: { code: newPlaceCode() }, select: { id: true, code: true, reviewedAt: true, changedAt: true } }));
}

/** Menyn har ändrats: den första ändringen efter en kontroll sparas, så att listan ska kontrolleras igen. */
async function touch(db: Db, now: Date): Promise<void> {
  const list = await ensureList(db);
  if (list.reviewedAt && !list.changedAt) await db.allergenList.update({ where: { id: list.id }, data: { changedAt: now } });
}

async function taken(db: Db, input: DishInput, except?: string): Promise<boolean> {
  return !!(await db.dish.findFirst({ where: { ...(except ? { id: { not: except } } : {}), name: { equals: input.name, mode: "insensitive" }, heading: { equals: input.heading, mode: "insensitive" } }, select: { id: true } }));
}

/** Allergenerna sparas i listans ordning, så att samma kryss alltid är samma rad oavsett i vilken ordning de sattes. */
const data = (input: DishInput) => ({ name: input.name, heading: input.heading, allergens: allergensOf(input.allergens).map((a) => a.key), guestNote: input.guestNote });

export async function createDish(db: Db, input: DishInput, now = new Date()): Promise<{ id: string } | "used" | "full"> {
  // Namnet kontrolleras först: ett fel mitt i en ändring avbryter hela ändringen.
  if (await taken(db, input)) return "used";
  if ((await db.dish.count()) >= MAX_DISHES) return "full";
  const dish = await db.dish.create({ data: data(input), select: { id: true } });
  await touch(db, now);
  return dish;
}

/** Ändrar en rätt. Det som inte har ändrats sparas inte om, och räknas inte som en ändring av menyn. */
export async function updateDish(db: Db, id: string, input: DishInput, now = new Date()): Promise<"ok" | "used" | "gone"> {
  const row = await db.dish.findFirst({ where: { id } });
  if (!row) return "gone";
  if (await taken(db, input, id)) return "used";
  const next = data(input);
  if (row.name === next.name && row.heading === next.heading && row.guestNote === next.guestNote && row.allergens.join() === next.allergens.join()) return "ok";
  await db.dish.update({ where: { id }, data: next });
  await touch(db, now);
  return "ok";
}

/** Tar bort en rätt som inte serveras längre. Den står kvar i ändringsloggen. */
export async function removeDish(db: Db, id: string, now = new Date()): Promise<void> {
  const n = await db.dish.deleteMany({ where: { id } });
  if (n.count) await touch(db, now);
}

/** Hela listan stämmer: dagen och vem som kontrollerade sparas, och ändringen sedan förra kontrollen nollställs. */
export async function reviewList(db: Db, by: { id: string; name: string }, now = new Date()): Promise<void> {
  const list = await ensureList(db);
  await db.allergenList.update({ where: { id: list.id }, data: { reviewedAt: now, reviewedById: by.id, reviewedByName: by.name, changedAt: null } });
}
