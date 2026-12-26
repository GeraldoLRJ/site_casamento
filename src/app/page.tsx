import type { Metadata } from "next";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_HERO_CONFIG,
  DEFAULT_THEME_CONFIG,
  resolveHeroConfig,
  resolveThemeConfig,
  type PublicSiteSettings,
} from "@/lib/theme/theme-css";
import type { PublicGift } from "@/lib/types/storefront";

export const dynamic = "force-dynamic";

interface RawPublicSettingsRow {
  couple_names?: string | null;
  wedding_date?: string | null;
  welcome_message?: string | null;
  min_partial_amount?: number | string | null;
  theme_config?: unknown;
  hero_config?: unknown;
  is_pix_configured?: boolean | null;
}

interface RawPublicGiftRow {
  id: string;
  title: string;
  description: string | null;
  store_url: string | null;
  image_url: string | null;
  target_amount: number | string;
  raised_amount: number | string;
  sort_order: number | string;
  created_at: string;
}

const DEFAULT_PUBLIC_SETTINGS: PublicSiteSettings = {
  couple_names: "Andreyna & Lucas",
  wedding_date: null,
  welcome_message:
    "Sua presença é o nosso maior presente. Caso deseje nos presentear, preparamos esta lista com muito carinho para o início da nossa nova história.",
  min_partial_amount: 20,
  theme_config: DEFAULT_THEME_CONFIG,
  hero_config: DEFAULT_HERO_CONFIG,
  is_pix_configured: false,
};

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

function mapPublicSettings(raw: RawPublicSettingsRow | null): PublicSiteSettings {
  if (!raw) return DEFAULT_PUBLIC_SETTINGS;

  const parsedMin = Number(raw.min_partial_amount);
  return {
    couple_names:
      raw.couple_names?.trim() || DEFAULT_PUBLIC_SETTINGS.couple_names,
    wedding_date: raw.wedding_date ?? null,
    welcome_message:
      raw.welcome_message?.trim() || DEFAULT_PUBLIC_SETTINGS.welcome_message,
    min_partial_amount:
      Number.isFinite(parsedMin) && parsedMin >= 1
        ? Math.round(parsedMin * 100) / 100
        : DEFAULT_PUBLIC_SETTINGS.min_partial_amount,
    theme_config: resolveThemeConfig(raw.theme_config),
    hero_config: resolveHeroConfig(raw.hero_config),
    is_pix_configured: Boolean(raw.is_pix_configured),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  if (!hasSupabaseEnv()) {
    return {
      title: "Lista de Presentes — Nosso Casamento",
      description:
        "Lista de presentes de casamento com colaboração via Pix e mensagens aos noivos.",
    };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .rpc("get_public_site_settings")
      .maybeSingle();
    const row = data as RawPublicSettingsRow | null;
    const coupleNames = row?.couple_names?.trim();

    if (coupleNames) {
      return {
        title: `${coupleNames} — Lista de Presentes`,
        description:
          row?.welcome_message?.trim() ||
          "Lista de presentes de casamento com colaboração via Pix e mensagens aos noivos.",
      };
    }
  } catch {
    // Fallback padrão quando Supabase não estiver acessível no momento
  }

  return {
    title: "Lista de Presentes — Nosso Casamento",
    description:
      "Lista de presentes de casamento com colaboração via Pix e mensagens aos noivos.",
  };
}

export default async function HomePage() {
  if (!hasSupabaseEnv()) {
    return (
      <StorefrontClient
        settings={DEFAULT_PUBLIC_SETTINGS}
        initialGifts={[]}
        loadError="As variáveis de ambiente do Supabase ainda não foram configuradas neste ambiente."
      />
    );
  }

  let settings: PublicSiteSettings = DEFAULT_PUBLIC_SETTINGS;
  let gifts: PublicGift[] = [];
  let loadError: string | null = null;

  try {
    const supabase = await createClient();

    const [settingsResult, giftsResult] = await Promise.all([
      supabase.rpc("get_public_site_settings").maybeSingle(),
      supabase
        .from("gifts")
        .select(
          "id, title, description, store_url, image_url, target_amount, raised_amount, sort_order, created_at"
        )
        .eq("is_published", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (!settingsResult.error && settingsResult.data) {
      settings = mapPublicSettings(
        settingsResult.data as RawPublicSettingsRow
      );
    }

    if (giftsResult.error) {
      loadError =
        "Não foi possível carregar a lista de presentes no momento. Recarregue a página para tentar novamente.";
    } else {
      gifts = ((giftsResult.data ?? []) as RawPublicGiftRow[]).map((row) => {
        const target = Number(row.target_amount);
        const raised = Number(row.raised_amount);
        const sortOrder = Number(row.sort_order);

        return {
          id: row.id,
          title: row.title,
          description: row.description,
          store_url: row.store_url,
          image_url: row.image_url,
          target_amount: Number.isFinite(target) ? target : 0,
          raised_amount: Number.isFinite(raised) ? raised : 0,
          sort_order: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : 0,
          created_at: row.created_at,
        };
      });
    }
  } catch {
    loadError =
      "Não foi possível conectar ao servidor no momento. Tente novamente em instantes.";
  }

  return (
    <StorefrontClient
      settings={settings}
      initialGifts={gifts}
      loadError={loadError}
    />
  );
}
