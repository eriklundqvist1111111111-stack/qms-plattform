import { redirect } from "next/navigation";
import { getSessionUser, moveSession } from "@/core/auth";
import { prisma } from "@/core/db";
import { DEMO_PEOPLE, demoEmail, demoOf, type DemoPerson } from "@/core/demo";
import { unscoped } from "@/core/scope";

/**
 * Byter mellan demoföretagen (docs/demo.md): den som redan är inne i en demo går till samma roll i en annan.
 * Bara för den som är inloggad i ett demoföretag, och bara till ett annat demoföretag. Alla andra hamnar på
 * översikten, eller på inloggningen.
 */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.isDemo) {
    const person = (Object.keys(DEMO_PEOPLE) as DemoPerson[]).find((p) => DEMO_PEOPLE[p].role === user.role) ?? "admin";
    const email = demoEmail(person, demoOf(new URL(req.url).searchParams.get("pack")));
    const target = await unscoped(() => prisma.user.findFirst({ where: { account: { email }, unit: { company: { isDemo: true } }, active: true }, select: { id: true } }));
    if (target) await moveSession(target.id);
  }
  redirect("/overview");
}
