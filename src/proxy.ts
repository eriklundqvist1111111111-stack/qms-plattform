import { NextResponse, type NextRequest } from "next/server";
import { cspFor } from "@/core/csp";

/**
 * Sätter reglerna för vad sidan får köra (src/core/csp.ts) på varje sida, med en ny slumpad nyckel per
 * förfrågan. Next läser nyckeln ur förfrågans huvud och sätter den på sina skript.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = cspFor(nonce, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Inte API:et, Nexts egna filer eller filer som hämtas (de har egna regler), och inte förhämtningar.
      source: "/((?!api|_next/static|_next/image|favicon.ico|logo|documents/file|.*/photo/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
