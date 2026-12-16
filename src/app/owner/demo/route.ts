import { redirect } from "next/navigation";
import { startSession } from "@/core/auth";
import { prisma } from "@/core/db";
import { DEMO_PEOPLE, demoEmail, demoOf, type DemoPerson } from "@/core/demo";
import { requireOwner } from "@/core/owner";
import { unscoped } from "@/core/scope";

/**
 * Ägarens egen väg in i demoföretagen (docs/demo.md), från ägarsidan: /owner/demo?pack=kitchen&role=staff.
 * Bara för den som har öppnat ägarsidan. Alla andra får "finns inte", så demon är fortfarande inte öppen.
 */
export async function GET(req: Request) {
  await requireOwner();
  const query = new URL(req.url).searchParams;
  const role = query.get("role") ?? "admin";
  const person = (Object.hasOwn(DEMO_PEOPLE, role) ? role : "admin") as DemoPerson;
  const email = demoEmail(person, demoOf(query.get("pack")));
  const user = await unscoped(() => prisma.user.findFirst({ where: { account: { email }, unit: { company: { isDemo: true } }, active: true }, select: { id: true } }));
  if (!user) redirect("/owner");
  await startSession(user.id);
  redirect("/overview");
}
