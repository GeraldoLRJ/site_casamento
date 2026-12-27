import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_THEME_CONFIG,
  themeConfigToCssVariables,
} from "@/lib/theme/theme-css";
import "./globals.css";

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant-garamond",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lista de Presentes — Nosso Casamento",
  description:
    "Lista de presentes de casamento com colaboração via Pix e mensagens aos noivos.",
};

async function loadThemeConfig(): Promise<unknown> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return DEFAULT_THEME_CONFIG;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .rpc("get_public_site_settings")
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_THEME_CONFIG;
    }

    return (data as { theme_config?: unknown }).theme_config ?? DEFAULT_THEME_CONFIG;
  } catch {
    return DEFAULT_THEME_CONFIG;
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeConfig = await loadThemeConfig();
  const themeStyle = themeConfigToCssVariables(themeConfig);

  return (
    <html
      lang="pt-BR"
      className={`${cormorantGaramond.variable} ${plusJakartaSans.variable}`}
      style={themeStyle}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background text-foreground font-sans antialiased"
      >
        {children}
      </body>
    </html>
  );
}
