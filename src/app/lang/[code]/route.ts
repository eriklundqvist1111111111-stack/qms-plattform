import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { langOf } from "@/core/i18n";
import { LANG_COOKIE } from "@/core/i18n/server";

/** Språkvalet på sidorna utan inloggning. Inloggade följer företagets språk. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const lang = langOf((await params).code);
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", sameSite: "lax", maxAge: 365 * 86_400 });
  redirect("/");
}
