"use server";

import { revalidatePath } from "next/cache";
import { getSafeHttpUrl } from "@/lib/formatters";
import { generatePixBrCode } from "@/lib/pix/brcode";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types/admin";
import type {
  SubmitContributionInput,
  SubmitContributionResult,
} from "@/lib/types/storefront";
import {
  contributionIdSchema,
  submitContributionSchema,
} from "@/lib/validations/contribution";

function revalidateContributionPaths() {
  revalidatePath("/admin/contribuicoes");
  revalidatePath("/admin");
  revalidatePath("/");
}

interface PixPayloadRow {
  pix_key: string;
  pix_receiver_name: string;
  pix_receiver_city: string;
  amount: number | string;
  gift_title: string;
}

export async function submitContribution(
  input: SubmitContributionInput
): Promise<ActionResult<SubmitContributionResult>> {
  const parsed = submitContributionSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Revise os dados informados antes de continuar.",
      code: "VALIDATION_ERROR",
      fieldErrors,
    };
  }

  const { giftId, guestName, guestMessage, amount, paymentMethod } =
    parsed.data;

  try {
    const supabase = await createClient();

    const { data: contributionIdData, error: createError } = await supabase.rpc(
      "create_contribution",
      {
        p_gift_id: giftId,
        p_guest_name: guestName,
        p_guest_message: guestMessage || null,
        p_amount: amount,
        p_payment_method: paymentMethod,
      }
    );

    if (createError) {
      revalidatePath("/");
      if (createError.code === "P0001" && createError.message?.trim()) {
        return {
          ok: false,
          error: createError.message.trim(),
          code: "CONTRIBUTION_REJECTED",
        };
      }
      return {
        ok: false,
        error:
          "Não foi possível registrar sua contribuição agora. Tente novamente em instantes.",
        code: createError.code ?? "RPC_ERROR",
      };
    }

    const contributionId =
      typeof contributionIdData === "string"
        ? contributionIdData
        : Array.isArray(contributionIdData) &&
            typeof contributionIdData[0] === "string"
          ? contributionIdData[0]
          : null;

    if (!contributionId) {
      return {
        ok: false,
        error:
          "Não foi possível confirmar o registro da contribuição. Atualize a página e tente novamente.",
        code: "MISSING_CONTRIBUTION_ID",
      };
    }

    if (paymentMethod === "store_purchase") {
      const { data: giftData } = await supabase
        .from("gifts")
        .select("title, target_amount, store_url")
        .eq("id", giftId)
        .maybeSingle();

      const parsedTarget = Number(giftData?.target_amount);
      const confirmedAmount =
        Number.isFinite(parsedTarget) && parsedTarget > 0
          ? parsedTarget
          : amount;

      revalidateContributionPaths();

      return {
        ok: true,
        data: {
          paymentMethod: "store_purchase",
          contributionId,
          giftId,
          giftTitle: giftData?.title ?? "Presente",
          guestName,
          amount: confirmedAmount,
          storeUrl: getSafeHttpUrl(giftData?.store_url),
        },
        message: "Presente registrado com sucesso!",
      };
    }

    const { data: pixRaw, error: pixError } = await supabase
      .rpc("get_pix_payload_data", { p_contribution_id: contributionId })
      .maybeSingle();

    if (pixError || !pixRaw) {
      revalidateContributionPaths();
      return {
        ok: false,
        error:
          "Sua contribuição foi registrada, mas não foi possível gerar o QR Code Pix agora. Tente novamente em instantes.",
        code: pixError?.code ?? "PIX_DATA_UNAVAILABLE",
      };
    }

    const pixData = pixRaw as PixPayloadRow;
    const confirmedAmount = Number(pixData.amount);
    if (!Number.isFinite(confirmedAmount) || confirmedAmount <= 0) {
      revalidateContributionPaths();
      return {
        ok: false,
        error:
          "Não foi possível validar o valor do Pix gerado. Atualize a página e tente novamente.",
        code: "INVALID_PIX_AMOUNT",
      };
    }

    const brCode = generatePixBrCode({
      pixKey: pixData.pix_key,
      receiverName: pixData.pix_receiver_name,
      receiverCity: pixData.pix_receiver_city,
      amount: confirmedAmount,
    });

    revalidateContributionPaths();

    return {
      ok: true,
      data: {
        paymentMethod: "pix",
        contributionId,
        giftId,
        giftTitle: pixData.gift_title,
        guestName,
        amount: confirmedAmount,
        brCode,
        receiverName: pixData.pix_receiver_name,
        receiverCity: pixData.pix_receiver_city,
      },
      message: "Contribuição registrada com sucesso!",
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.trim().length > 0
          ? "Não foi possível gerar o código Pix neste momento. Tente novamente em instantes."
          : "Ocorreu um erro inesperado ao registrar sua contribuição. Tente novamente.",
      code: "UNEXPECTED_ERROR",
    };
  }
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
