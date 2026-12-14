import { redirect } from "next/navigation";
import { startSession } from "@/core/auth";
import { prisma } from "@/core/db";
import { DEMO_PEOPLE, type DemoPerson } from "@/core/demo";
import { unscoped } from "@/core/scope";

/**
 * Knappen "Prova demon" på startsidan: loggar in som den ansvariga i demoföretaget. Med ?role=staff,
 * safety eller reader öppnas demon som en annan roll.
 */
export async function GET(req: Request) {
  const role = new URL(req.url).searchParams.get("role") ?? "admin";
  const person = DEMO_PEOPLE[(role in DEMO_PEOPLE ? role : "admin") as DemoPerson];
  const user = await unscoped(() =>
    prisma.user.findFirst({ where: { account: { email: person.email }, unit: { company: { isDemo: true } }, active: true }, select: { id: true } }),
  );
  if (!user) redirect("/?demo=missing");
  await startSession(user.id);
  redirect("/overview");
}
