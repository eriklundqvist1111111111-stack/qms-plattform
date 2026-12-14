"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { newPlaceCode, placeNameSchema } from "@/core/places";

export type PlaceState = { error?: string; ok?: number };

const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Ny plats med en egen, slumpad QR-kod. Bara den ansvariga. */
export async function addPlace(_prev: PlaceState, form: FormData): Promise<PlaceState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  const name = placeNameSchema.safeParse(form.get("name"));
  if (!name.success) return { error: s.errPlaceName };
  try {
    await asUser(admin, (db) => db.place.create({ data: { name: name.data, code: newPlaceCode() } }));
  } catch (e) {
    // Namnet finns redan. (Att två slumpade koder krockar händer i praktiken aldrig.)
    if (isUnique(e)) return { error: s.errPlaceUsed };
    throw e;
  }
  revalidatePath("/settings", "layout");
  return { ok: Date.now() };
}

/** Byter namn. Koden är densamma, så skylten fortsätter fungera. */
export async function renamePlace(id: string, _prev: PlaceState, form: FormData): Promise<PlaceState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  const name = placeNameSchema.safeParse(form.get("name"));
  if (!name.success) return { error: s.errPlaceName };
  try {
    await asUser(admin, (db) => db.place.updateMany({ where: { id }, data: { name: name.data } }));
  } catch (e) {
    if (isUnique(e)) return { error: s.errPlaceUsed };
    throw e;
  }
  revalidatePath("/settings", "layout");
  return { ok: Date.now() };
}

/** Stänger av eller sätter på en plats. En avstängd plats tar inte emot något, men det som kommit in ligger kvar. */
export async function setPlaceActive(id: string, active: boolean): Promise<void> {
  const admin = await requireUser({ admin: true });
  await asUser(admin, (db) => db.place.updateMany({ where: { id }, data: { active } }));
  revalidatePath("/settings", "layout");
}
