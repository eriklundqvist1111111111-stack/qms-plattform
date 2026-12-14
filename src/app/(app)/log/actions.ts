"use server";

import { redirect } from "next/navigation";
import { verifyAudit, type Verification } from "@/core/audit-store";
import { requireUser } from "@/core/auth";
import { canReadLog } from "@/core/roles";

/** Räknar om hela kedjan av fingeravtryck för den inloggades företag. */
export async function checkLog(): Promise<Verification> {
  const user = await requireUser();
  if (!canReadLog(user.role)) redirect("/settings");
  return verifyAudit(user.companyId);
}
