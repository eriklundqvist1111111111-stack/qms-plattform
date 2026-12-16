import { recordError } from "@/core/alarms";

/**
 * Tar emot fel som hände i webbläsaren (src/components/app/error-screen.tsx), till larmen (docs/sakerhet.md).
 * Adressen är öppen, eftersom fel också händer på sidor utan inloggning. Därför: bara från appens egna sidor,
 * korta texter, och ett tak för hur många olika fel som tas emot per dygn (src/core/alarms.ts). Svaret säger
 * aldrig om felet sparades.
 */
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return new Response(null, { status: 204 });
  const text = await request.text().catch(() => "");
  if (text.length > 4000) return new Response(null, { status: 204 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 204 });
  }
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const message = typeof b.message === "string" ? b.message : "";
  const place = typeof b.place === "string" ? b.place : "";
  if (message && place.startsWith("/")) await recordError({ kind: "client", place, message, stack: typeof b.stack === "string" ? b.stack : undefined });
  return new Response(null, { status: 204 });
}
