import { getSessionUser } from "@/core/auth";
import { logoType } from "@/core/logo";
import { readLogo } from "@/core/logo-store";

/** Det inloggade företagets logotyp. Företaget kommer från inloggningen, aldrig från adressen. */
export async function GET() {
  const user = await getSessionUser();
  const logo = user ? await readLogo(user.companyId) : null;
  // Typen läses ur bilden en gång till, så att inget annat än en bild någonsin skickas härifrån.
  const type = logo ? logoType(logo.data) : null;
  if (!logo || !type) return new Response(null, { status: 404 });
  return new Response(Buffer.from(logo.data), { headers: { "Content-Type": type, "Cache-Control": "private, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } });
}
