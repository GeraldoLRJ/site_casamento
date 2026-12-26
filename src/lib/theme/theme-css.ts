import type { CSSProperties } from "react";

export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  ring: string;
}

export interface ThemeFonts {
  heading: string;
  body: string;
}

export interface ThemeConfig {
  preset: string;
  fonts: ThemeFonts;
  colors: ThemeColors;
  radius: string;
}

export interface HeroImage {
  url: string;
  alt: string;
  caption?: string;
}

export interface HeroConfig {
  mode: "banner" | "carousel";
  eyebrow: string;
  italicSubtitle: string;
  autoplayMs: number;
  images: HeroImage[];
}

export interface PublicSiteSettings {
  couple_names: string;
  wedding_date: string | null;
  welcome_message: string;
  min_partial_amount: number;
  theme_config: ThemeConfig;
  hero_config: HeroConfig;
  is_pix_configured: boolean;
}

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  preset: "editorial-cream",
  fonts: {
    heading: "Cormorant Garamond",
    body: "Plus Jakarta Sans",
  },
  colors: {
    background: "#FAF8F5",
    foreground: "#221F1D",
    card: "#F4F0EA",
    cardForeground: "#221F1D",
    popover: "#FAF8F5",
    popoverForeground: "#221F1D",
    primary: "#262220",
    primaryForeground: "#FAF8F5",
    secondary: "#EFEAE2",
    secondaryForeground: "#221F1D",
    muted: "#EFEAE2",
    mutedForeground: "#78716C",
    accent: "#EAD8D0",
    accentForeground: "#262220",
    destructive: "#9E3B33",
    destructiveForeground: "#FAF8F5",
    border: "#E6E0D6",
    input: "#E6E0D6",
    ring: "#262220",
  },
  radius: "0.25rem",
};

export const DEFAULT_HERO_CONFIG: HeroConfig = {
  mode: "carousel",
  eyebrow: "LISTA DE PRESENTES • NOSSO CASAMENTO",
  italicSubtitle: "Memórias para toda a vida.",
  autoplayMs: 5500,
  images: [
    {
      url: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1400&q=85",
      alt: "Foto editorial do casal",
      caption: "O início da nossa história",
    },
    {
      url: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1400&q=85",
      alt: "Celebração ao ar livre",
      caption: "Celebrando juntos",
    },
    {
      url: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1400&q=85",
      alt: "Recepção e mesa posta",
      caption: "Nosso novo lar",
    },
  ],
};

const HEADING_FONT_VARIABLES: Record<string, string> = {
  "Cormorant Garamond": "var(--font-cormorant-garamond)",
};

const BODY_FONT_VARIABLES: Record<string, string> = {
  "Plus Jakarta Sans": "var(--font-plus-jakarta-sans)",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

export function resolveThemeConfig(raw?: unknown): ThemeConfig {
  if (!isRecord(raw)) {
    return DEFAULT_THEME_CONFIG;
  }

  const rawFonts = isRecord(raw.fonts) ? raw.fonts : {};
  const rawColors = isRecord(raw.colors) ? raw.colors : {};
  const defaults = DEFAULT_THEME_CONFIG.colors;

  return {
    preset: readString(raw.preset, DEFAULT_THEME_CONFIG.preset),
    fonts: {
      heading: readString(rawFonts.heading, DEFAULT_THEME_CONFIG.fonts.heading),
      body: readString(rawFonts.body, DEFAULT_THEME_CONFIG.fonts.body),
    },
    colors: {
      background: readString(rawColors.background, defaults.background),
      foreground: readString(rawColors.foreground, defaults.foreground),
      card: readString(rawColors.card, defaults.card),
      cardForeground: readString(
        rawColors.cardForeground,
        defaults.cardForeground
      ),
      popover: readString(rawColors.popover, defaults.popover),
      popoverForeground: readString(
        rawColors.popoverForeground,
        defaults.popoverForeground
      ),
      primary: readString(rawColors.primary, defaults.primary),
      primaryForeground: readString(
        rawColors.primaryForeground,
        defaults.primaryForeground
      ),
      secondary: readString(rawColors.secondary, defaults.secondary),
      secondaryForeground: readString(
        rawColors.secondaryForeground,
        defaults.secondaryForeground
      ),
      muted: readString(rawColors.muted, defaults.muted),
      mutedForeground: readString(
        rawColors.mutedForeground,
        defaults.mutedForeground
      ),
      accent: readString(rawColors.accent, defaults.accent),
      accentForeground: readString(
        rawColors.accentForeground,
        defaults.accentForeground
      ),
      destructive: readString(rawColors.destructive, defaults.destructive),
      destructiveForeground: readString(
        rawColors.destructiveForeground,
        defaults.destructiveForeground
      ),
      border: readString(rawColors.border, defaults.border),
      input: readString(rawColors.input, defaults.input),
      ring: readString(rawColors.ring, defaults.ring),
    },
    radius: readString(raw.radius, DEFAULT_THEME_CONFIG.radius),
  };
}

export function resolveHeroConfig(raw?: unknown): HeroConfig {
  if (!isRecord(raw)) {
    return DEFAULT_HERO_CONFIG;
  }

  const mode: HeroConfig["mode"] =
    raw.mode === "banner"
      ? "banner"
      : raw.mode === "carousel"
        ? "carousel"
        : DEFAULT_HERO_CONFIG.mode;

  const eyebrow = readString(raw.eyebrow, DEFAULT_HERO_CONFIG.eyebrow);
  const italicSubtitle = readString(
    raw.italicSubtitle,
    DEFAULT_HERO_CONFIG.italicSubtitle
  );

  const rawAutoplay = Number(raw.autoplayMs);
  const autoplayMs =
    Number.isFinite(rawAutoplay) && rawAutoplay >= 2000
      ? Math.round(rawAutoplay)
      : DEFAULT_HERO_CONFIG.autoplayMs;

  const parsedImages: HeroImage[] = [];
  if (Array.isArray(raw.images)) {
    for (const item of raw.images) {
      if (!isRecord(item)) continue;
      const url = typeof item.url === "string" ? item.url.trim() : "";
      if (!url) continue;
      const alt = readString(item.alt, "Foto editorial do casal");
      const caption =
        typeof item.caption === "string" && item.caption.trim().length > 0
          ? item.caption.trim()
          : undefined;
      parsedImages.push({ url, alt, caption });
    }
  }

  return {
    mode,
    eyebrow,
    italicSubtitle,
    autoplayMs,
    images:
      parsedImages.length > 0 ? parsedImages : DEFAULT_HERO_CONFIG.images,
  };
}

export type ThemeCssVariables = CSSProperties & Record<`--${string}`, string>;

export function themeConfigToCssVariables(raw?: unknown): ThemeCssVariables {
  const theme = resolveThemeConfig(raw);
  const headingVar =
    HEADING_FONT_VARIABLES[theme.fonts.heading] ??
    "var(--font-cormorant-garamond)";
  const bodyVar =
    BODY_FONT_VARIABLES[theme.fonts.body] ?? "var(--font-plus-jakarta-sans)";

  return {
    "--background": theme.colors.background,
    "--foreground": theme.colors.foreground,
    "--card": theme.colors.card,
    "--card-foreground": theme.colors.cardForeground,
    "--popover": theme.colors.popover,
    "--popover-foreground": theme.colors.popoverForeground,
    "--primary": theme.colors.primary,
    "--primary-foreground": theme.colors.primaryForeground,
    "--secondary": theme.colors.secondary,
    "--secondary-foreground": theme.colors.secondaryForeground,
    "--muted": theme.colors.muted,
    "--muted-foreground": theme.colors.mutedForeground,
    "--accent": theme.colors.accent,
    "--accent-foreground": theme.colors.accentForeground,
    "--destructive": theme.colors.destructive,
    "--destructive-foreground": theme.colors.destructiveForeground,
    "--border": theme.colors.border,
    "--input": theme.colors.input,
    "--ring": theme.colors.ring,
    "--radius": theme.radius,
    "--font-heading-active": headingVar,
    "--font-body-active": bodyVar,
  };
}
