import type { Metadata, Viewport } from "next";
import { Poppins, Space_Grotesk } from "next/font/google";
import { getSessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { DEFAULT_ROLES, themeStyle } from "@/core/theme";
import "./globals.css";

// Standardens typsnitt, och det som ett företag kan välja i stället (FONTS i src/core/theme.ts).
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getT();
  return { title: { default: m.app.name, template: `%s · ${m.app.name}` }, description: m.app.description };
}

/** Webbläsarens egen kant får huvudfärgen. */
export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await getSessionUser())?.theme?.brand ?? DEFAULT_ROLES.brand };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang } = await getT();
  // Företagets eget utseende sätts som roller på hela sidan (docs/utseende.md). Utan inloggning gäller standarden.
  const theme = (await getSessionUser())?.theme ?? null;
  return (
    <html lang={lang} className={`${space.variable} ${poppins.variable}`} style={themeStyle(theme)}>
      <body>{children}</body>
    </html>
  );
}
