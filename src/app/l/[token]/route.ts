import { redirect } from "next/navigation";
import { startSession } from "@/core/auth";
import { openReadLink } from "@/core/read-links";

/**
 * En läslänk (docs/grunden.md): loggar in som läsare så länge länken gäller, och aldrig längre. En länk
 * som har gått ut eller återkallats leder till en sida som säger det.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const opened = await openReadLink((await params).token);
  if (!opened) redirect("/l");
  await startSession(opened.userId, opened.expiresAt);
  redirect("/overview");
}
