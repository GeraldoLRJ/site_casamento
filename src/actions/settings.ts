"use server";

import { revalidatePath } from "next/cache";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import type { ActionResult, SiteSettingsAdmin } from "@/lib/types/admin";
import { siteSettingsSchema } from "@/lib/validations/settings";

const SITE_SETTINGS_SELECT =
  "id, couple_names, wedding_date, welcome_message, pix_key, pix_receiver_name, pix_receiver_city, min_partial_amount, updated_at";

export async function updateSiteSettings(
  input: unknown
): Promise<ActionResult<SiteSettingsAdmin>> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      error: "Sessão expirada ou acesso não autorizado.",
    };
  }

  const parsed = siteSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }

    return {
      ok: false,
      error: "Revise os campos destacados antes de salvar as configurações.",
      fieldErrors,
    };
  }

  // REGRA CRÍTICA: nunca enviar theme_config nem hero_config no update
  // para preservar os campos JSONB de tema e hero no banco.
  const { data, error } = await auth.supabase
    .from("site_settings")
    .update({
      couple_names: parsed.data.couple_names,
      wedding_date: parsed.data.wedding_date,
      welcome_message: parsed.data.welcome_message,
      pix_key: parsed.data.pix_key,
      pix_receiver_name: parsed.data.pix_receiver_name,
      pix_receiver_city: parsed.data.pix_receiver_city,
      min_partial_amount: parsed.data.min_partial_amount,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select(SITE_SETTINGS_SELECT)
    .single();

  if (error || !data) {
    return {
      ok: false,
      error:
        "Não foi possível salvar as configurações no banco de dados. Tente novamente em instantes.",
    };
  }

  const normalized: SiteSettingsAdmin = {
    id: Number(data.id),
    couple_names: String(data.couple_names ?? ""),
    wedding_date: data.wedding_date ? String(data.wedding_date) : null,
    welcome_message: String(data.welcome_message ?? ""),
    pix_key: String(data.pix_key ?? ""),
    pix_receiver_name: String(data.pix_receiver_name ?? ""),
    pix_receiver_city: String(data.pix_receiver_city ?? ""),
    min_partial_amount: Number(data.min_partial_amount),
    updated_at: String(data.updated_at ?? new Date().toISOString()),
  };

  revalidatePath("/admin/configuracoes");
  revalidatePath("/admin");
  revalidatePath("/");

  return {
    ok: true,
    data: normalized,
    message: "Configurações salvas com sucesso.",
  };
}
