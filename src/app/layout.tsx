import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { DEFAULT_ROLES, themeStyle } from "@/core/theme";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-bricolage" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-jetbrains" });

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getT();
  return { title: { default: m.app.name, template: `%s · ${m.app.name}` }, description: m.app.description };
}

/** Webbläsarens egen kant får menyns färg. */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await getSessionUser())?.theme?.nav ?? DEFAULT_ROLES.nav };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang } = await getT();
  // Företagets egna färger sätts som roller på hela sidan (docs/utseende.md). Utan inloggning gäller standarden.
  const theme = (await getSessionUser())?.theme ?? null;
  return (
    <html lang={lang} className={`${bricolage.variable} ${instrument.variable} ${jetbrains.variable}`} style={themeStyle(theme)}>
      <body>{children}</body>
    </html>
  );
}
