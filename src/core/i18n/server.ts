/** Texterna för den som tittar: företagets språk när man är inloggad, annars valet på startsidan. */
import "server-only";
import { cookies } from "next/headers";
import { getSessionUser } from "../auth";
import { langOf, MESSAGES, type Lang, type Messages } from "./index";

export const LANG_COOKIE = "qms_lang";

/** Språket på sidorna utan inloggning: kakan som startsidans språkval sätter, annars svenska. */
export async function publicLang(): Promise<Lang> {
  return langOf((await cookies()).get(LANG_COOKIE)?.value);
}

export async function getT(): Promise<{ lang: Lang; m: Messages }> {
  const user = await getSessionUser();
  const lang = user ? user.lang : await publicLang();
  return { lang, m: MESSAGES[lang] };
}
