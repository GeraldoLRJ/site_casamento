"use server";

import { revalidatePath } from "next/cache";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import type { ActionResult, GiftAdmin } from "@/lib/types/admin";
import {
  extractGiftFieldErrors,
  giftIdSchema,
  giftSchema,
} from "@/lib/validations/gift";

const GIFT_SELECT_COLUMNS =
  "id, title, description, store_url, image_url, target_amount, raised_amount, is_published, sort_order, created_at, updated_at";

const HAS_CONTRIBUTIONS_MESSAGE =
  "Este presente já possui contribuições registradas e não pode ser excluído permanentemente. Arquive-o para ocultá-lo da vitrine preservando o histórico.";

const STORAGE_BUCKET = "gift-images";
const STORAGE_PUBLIC_PREFIX = `/storage/v1/object/public/${STORAGE_BUCKET}/`;

interface RawGiftRow {
  id: string;
  title: string;
  description: string | null;
  store_url: string | null;
  image_url: string | null;
  target_amount: number | string;
  raised_amount: number | string;
  is_published: boolean;
  sort_order: number | string;
  created_at: string;
  updated_at: string;
}

function normalizeGiftRow(row: RawGiftRow, contributionCount: number): GiftAdmin {
  const targetAmount = Number(row.target_amount);
  const raisedAmount = Number(row.raised_amount);
  const sortOrder = Number(row.sort_order);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    store_url: row.store_url,
    image_url: row.image_url,
    target_amount: Number.isFinite(targetAmount) ? targetAmount : 0,
    raised_amount: Number.isFinite(raisedAmount) ? raisedAmount : 0,
    is_published: Boolean(row.is_published),
    sort_order: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
    contribution_count: contributionCount,
  };
}

function extractStorageObjectPath(imageUrl: string | null): string | null {
  if (!imageUrl) return null;

  try {
    const parsedUrl = new URL(imageUrl);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl) {
      const expectedOrigin = new URL(supabaseUrl).origin;
      if (parsedUrl.origin !== expectedOrigin) {
        return null;
      }
    }

    const prefixIndex = parsedUrl.pathname.indexOf(STORAGE_PUBLIC_PREFIX);
    if (prefixIndex === -1) return null;

    const rawObjectPath = parsedUrl.pathname.slice(
      prefixIndex + STORAGE_PUBLIC_PREFIX.length
    );
    const decodedPath = decodeURIComponent(rawObjectPath).trim();
    if (!decodedPath || decodedPath.includes("..")) {
      return null;
    }

    return decodedPath;
  } catch {
    return null;
  }
}

function revalidateGiftRoutes() {
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function createGift(
  input: unknown
): Promise<ActionResult<GiftAdmin>> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sua sessão expirou. Faça login novamente para continuar.",
    };
  }

  const parsed = giftSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Verifique os campos destacados antes de salvar.",
      fieldErrors: extractGiftFieldErrors(parsed.error),
    };
  }

  const { supabase } = auth;
  const payload = parsed.data;

  const { data, error } = await supabase
    .from("gifts")
    .insert({
      title: payload.title,
      description: payload.description,
      store_url: payload.store_url,
      image_url: payload.image_url,
      target_amount: payload.target_amount,
      sort_order: payload.sort_order,
      is_published: payload.is_published,
    })
    .select(GIFT_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: error?.code ?? "DATABASE_ERROR",
      error: "Não foi possível criar o presente. Tente novamente.",
    };
  }

  revalidateGiftRoutes();

  return {
    ok: true,
    data: normalizeGiftRow(data as RawGiftRow, 0),
    message: "Presente criado com sucesso.",
  };
}

export async function updateGift(
  id: string,
  input: unknown
): Promise<ActionResult<GiftAdmin>> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sua sessão expirou. Faça login novamente para continuar.",
    };
  }

  const parsedId = giftIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      code: "INVALID_ID",
      error: parsedId.error.issues[0]?.message ?? "Identificador inválido.",
    };
  }

  const parsed = giftSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Verifique os campos destacados antes de salvar.",
      fieldErrors: extractGiftFieldErrors(parsed.error),
    };
  }

  const { supabase } = auth;
  const payload = parsed.data;

  // Nunca sobrescreve raised_amount: o saldo arrecadado é mantido exclusivamente pelas contribuições.
  const { data, error } = await supabase
    .from("gifts")
    .update({
      title: payload.title,
      description: payload.description,
      store_url: payload.store_url,
      image_url: payload.image_url,
      target_amount: payload.target_amount,
      sort_order: payload.sort_order,
      is_published: payload.is_published,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .select(GIFT_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: error.code ?? "DATABASE_ERROR",
      error: "Não foi possível atualizar o presente. Tente novamente.",
    };
  }

  if (!data) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Presente não encontrado.",
    };
  }

  const { count } = await supabase
    .from("contributions")
    .select("id", { count: "exact", head: true })
    .eq("gift_id", parsedId.data);

  revalidateGiftRoutes();

  return {
    ok: true,
    data: normalizeGiftRow(data as RawGiftRow, count ?? 0),
    message: "Presente atualizado com sucesso.",
  };
}

export async function archiveGift(id: string): Promise<ActionResult> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sua sessão expirou. Faça login novamente para continuar.",
    };
  }

  const parsedId = giftIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      code: "INVALID_ID",
      error: parsedId.error.issues[0]?.message ?? "Identificador inválido.",
    };
  }

  const { supabase } = auth;
  const { data, error } = await supabase
    .from("gifts")
    .update({
      is_published: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: error.code ?? "DATABASE_ERROR",
      error: "Não foi possível arquivar o presente. Tente novamente.",
    };
  }

  if (!data) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Presente não encontrado.",
    };
  }

  revalidateGiftRoutes();

  return {
    ok: true,
    data: undefined,
    message: "Presente arquivado e ocultado da vitrine.",
  };
}

export async function toggleGiftPublished(
  id: string,
  isPublished: boolean
): Promise<ActionResult> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sua sessão expirou. Faça login novamente para continuar.",
    };
  }

  const parsedId = giftIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      code: "INVALID_ID",
      error: parsedId.error.issues[0]?.message ?? "Identificador inválido.",
    };
  }

  if (typeof isPublished !== "boolean") {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Estado de publicação inválido.",
    };
  }

  const { supabase } = auth;
  const { data, error } = await supabase
    .from("gifts")
    .update({
      is_published: isPublished,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: error.code ?? "DATABASE_ERROR",
      error: isPublished
        ? "Não foi possível republicar o presente. Tente novamente."
        : "Não foi possível arquivar o presente. Tente novamente.",
    };
  }

  if (!data) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Presente não encontrado.",
    };
  }

  revalidateGiftRoutes();

  return {
    ok: true,
    data: undefined,
    message: isPublished
      ? "Presente republicado na vitrine."
      : "Presente arquivado e ocultado da vitrine.",
  };
}

export async function deleteGift(id: string): Promise<ActionResult> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      error: "Sua sessão expirou. Faça login novamente para continuar.",
    };
  }

  const parsedId = giftIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      code: "INVALID_ID",
      error: parsedId.error.issues[0]?.message ?? "Identificador inválido.",
    };
  }

  const { supabase } = auth;
  const giftId = parsedId.data;

  const { count, error: countError } = await supabase
    .from("contributions")
    .select("id", { count: "exact", head: true })
    .eq("gift_id", giftId);

  if (countError) {
    return {
      ok: false,
      code: countError.code ?? "DATABASE_ERROR",
      error: "Não foi possível verificar as contribuições deste presente.",
    };
  }

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      code: "HAS_CONTRIBUTIONS",
      contributionCount: count ?? 1,
      error: HAS_CONTRIBUTIONS_MESSAGE,
    };
  }

  const { data: existingGift, error: fetchError } = await supabase
    .from("gifts")
    .select("id, image_url")
    .eq("id", giftId)
    .maybeSingle();

  if (fetchError) {
    return {
      ok: false,
      code: fetchError.code ?? "DATABASE_ERROR",
      error: "Não foi possível localizar o presente para exclusão.",
    };
  }

  if (!existingGift) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Presente não encontrado.",
    };
  }

  const { data: deletedGift, error: deleteError } = await supabase
    .from("gifts")
    .delete()
    .eq("id", giftId)
    .select("id")
    .maybeSingle();

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        ok: false,
        code: "HAS_CONTRIBUTIONS",
        error: HAS_CONTRIBUTIONS_MESSAGE,
      };
    }

    return {
      ok: false,
      code: deleteError.code ?? "DATABASE_ERROR",
      error: "Não foi possível excluir o presente. Tente novamente.",
    };
  }

  if (!deletedGift) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Presente não encontrado.",
    };
  }

  // Remoção best-effort da imagem no Storage caso pertença ao bucket gift-images.
  const objectPath = extractStorageObjectPath(
    (existingGift as { image_url: string | null }).image_url
  );
  if (objectPath) {
    try {
      await supabase.storage.from(STORAGE_BUCKET).remove([objectPath]);
    } catch {
      // Falha ao limpar o arquivo não deve invalidar a exclusão já concluída no banco.
    }
  }

  revalidateGiftRoutes();

  return {
    ok: true,
    data: undefined,
    message: "Presente excluído permanentemente.",
  };
}
