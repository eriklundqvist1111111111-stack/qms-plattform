import { redirect } from "next/navigation";
import { startSession } from "@/core/auth";
import { prisma } from "@/core/db";
import { DEMO_PEOPLE, demoEmail, demoOf, type DemoPerson } from "@/core/demo";
import { openDemoLink } from "@/core/demo-request-store";
import { unscoped } from "@/core/scope";

/**
 * En personlig demolänk (docs/demo.md): loggar in som den ansvariga i demoföretaget så länge länken gäller.
 * Med ?role=staff, safety eller reader öppnas demon som en annan roll.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await openDemoLink(token))) redirect("/?demo=expired#demo");
  const query = new URL(req.url).searchParams;
  const role = query.get("role") ?? "admin";
  const person = (Object.hasOwn(DEMO_PEOPLE, role) ? role : "admin") as DemoPerson;
  // Med ?pack=kitchen eller preschool öppnas kökets eller förskolans demo. Annars verkstaden.
  const email = demoEmail(person, demoOf(query.get("pack")));
  const user = await unscoped(() =>
    prisma.user.findFirst({ where: { account: { email }, unit: { company: { isDemo: true } }, active: true }, select: { id: true } }),
  );
  if (!user) redirect("/?demo=missing");
  await startSession(user.id);
  redirect("/overview");
}
