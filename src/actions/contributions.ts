"use server";

import { revalidatePath } from "next/cache";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import type { ActionResult } from "@/lib/types/admin";
import { contributionIdSchema } from "@/lib/validations/contribution";

function revalidateContributionPaths() {
  revalidatePath("/admin/contribuicoes");
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function cancelContribution(id: string): Promise<ActionResult> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      error: "Sua sessão expirou. Faça login novamente para continuar.",
      code: "UNAUTHORIZED",
    };
  }

  const parsedId = contributionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      error:
        parsedId.error.issues[0]?.message ??
        "Identificador de contribuição inválido.",
      code: "INVALID_ID",
    };
  }

  try {
    const { data, error } = await auth.supabase
      .from("contributions")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
      })
      .eq("id", parsedId.data)
      .neq("status", "cancelled")
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error:
          "Não foi possível cancelar a contribuição agora. Tente novamente em instantes.",
        code: error.code,
      };
    }

    if (!data) {
      const { data: existing, error: lookupError } = await auth.supabase
        .from("contributions")
        .select("id, status")
        .eq("id", parsedId.data)
        .maybeSingle();

      if (lookupError) {
        return {
          ok: false,
          error:
            "Não foi possível verificar o status desta contribuição. Tente novamente.",
          code: lookupError.code,
        };
      }

      if (!existing) {
        return {
          ok: false,
          error: "Contribuição não encontrada.",
          code: "NOT_FOUND",
        };
      }

      if (existing.status === "cancelled") {
        return {
          ok: false,
          error: "Esta contribuição já foi cancelada anteriormente.",
          code: "ALREADY_CANCELLED",
        };
      }

      return {
        ok: false,
        error: "Não foi possível cancelar esta contribuição no momento.",
        code: "CONFLICT",
      };
    }

    // O trigger trg_sync_gift_raised_amount recalcula gifts.raised_amount automaticamente.
    revalidateContributionPaths();

    return {
      ok: true,
      data: undefined,
      message: "Contribuição cancelada e saldo do presente restaurado.",
    };
  } catch {
    return {
      ok: false,
      error:
        "Ocorreu um erro inesperado ao cancelar a contribuição. Tente novamente.",
      code: "UNEXPECTED_ERROR",
    };
  }
}

export async function deleteContribution(id: string): Promise<ActionResult> {
  const auth = await requireAdminUser();
  if (!auth) {
    return {
      ok: false,
      error: "Sua sessão expirou. Faça login novamente para continuar.",
      code: "UNAUTHORIZED",
    };
  }

  const parsedId = contributionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      error:
        parsedId.error.issues[0]?.message ??
        "Identificador de contribuição inválido.",
      code: "INVALID_ID",
    };
  }

  try {
    const { data, error } = await auth.supabase
      .from("contributions")
      .delete()
      .eq("id", parsedId.data)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error:
          "Não foi possível excluir a contribuição agora. Tente novamente em instantes.",
        code: error.code,
      };
    }

    if (!data) {
      return {
        ok: false,
        error: "Contribuição não encontrada.",
        code: "NOT_FOUND",
      };
    }

    // O trigger trg_sync_gift_raised_amount recalcula gifts.raised_amount automaticamente.
    revalidateContributionPaths();

    return {
      ok: true,
      data: undefined,
      message: "Contribuição excluída e saldo do presente atualizado.",
    };
  } catch {
    return {
      ok: false,
      error:
        "Ocorreu um erro inesperado ao excluir a contribuição. Tente novamente.",
      code: "UNEXPECTED_ERROR",
    };
  }
}
