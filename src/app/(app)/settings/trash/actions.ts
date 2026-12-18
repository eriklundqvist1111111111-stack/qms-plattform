"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { withTrash } from "@/core/trash";
import { restoreFromTrash } from "@/modules/hook-registry";

export type RestoreState = { error: string | null; done?: number };

/** Lägger tillbaka en rad ur papperskorgen (docs/papperskorg.md). Bara den ansvariga. */
export async function restoreItem(key: string, id: string, _prev: RestoreState): Promise<RestoreState> {
  const user = await requireUser({ admin: true });
  const { m } = await getT();
  const ok = await withTrash(() => asUser(user, (db) => restoreFromTrash(db, user, String(key).slice(0, 40), String(id).slice(0, 40))));
  if (!ok) return { error: m.trash.gone };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}
