import { z } from "zod";
import { generatePixBrCode, normalizeEmvText } from "@/lib/pix/brcode";
import type { SiteSettingsAdmin } from "@/lib/types/admin";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export const siteSettingsSchema = z
  .object({
    couple_names: z
      .string({ error: "Informe os nomes do casal." })
      .trim()
      .min(2, "Informe pelo menos 2 caracteres para os nomes do casal.")
      .max(120, "Os nomes do casal podem ter no máximo 120 caracteres."),
    wedding_date: z
      .string()
      .trim()
      .nullish()
      .transform((value) => (value ? value : null))
      .refine(
        (value) => value === null || isValidIsoCalendarDate(value),
        "Informe uma data válida no formato AAAA-MM-DD."
      ),
    welcome_message: z
      .string({ error: "Informe a mensagem de boas-vindas." })
      .trim()
      .min(10, "A mensagem de boas-vindas deve ter pelo menos 10 caracteres.")
      .max(1000, "A mensagem de boas-vindas pode ter no máximo 1000 caracteres."),
    min_partial_amount: z
      .number({ error: "Informe um valor mínimo válido." })
      .finite("Informe um valor mínimo válido.")
      .min(1, "O valor mínimo de contribuição deve ser de pelo menos R$ 1,00.")
      .max(100000, "O valor mínimo de contribuição não pode exceder R$ 100.000,00.")
      .transform((value) => Math.round(value * 100) / 100),
    pix_key: z
      .string({ error: "Chave Pix inválida." })
      .trim()
      .max(77, "A chave Pix pode ter no máximo 77 caracteres."),
    pix_receiver_name: z
      .string({ error: "Nome do recebedor Pix inválido." })
      .trim()
      .max(60, "O nome do recebedor Pix pode ter no máximo 60 caracteres."),
    pix_receiver_city: z
      .string({ error: "Cidade do recebedor Pix inválida." })
      .trim()
      .max(40, "A cidade do recebedor Pix pode ter no máximo 40 caracteres."),
  })
  .superRefine((data, ctx) => {
    const hasPixKey = data.pix_key.length > 0;
    const hasReceiverName = data.pix_receiver_name.length > 0;
    const hasReceiverCity = data.pix_receiver_city.length > 0;
    const hasAnyPixField = hasPixKey || hasReceiverName || hasReceiverCity;

    if (!hasAnyPixField) {
      return;
    }

    if (!hasPixKey) {
      ctx.addIssue({
        code: "custom",
        path: ["pix_key"],
        message: "Informe a chave Pix para concluir a configuração.",
      });
    }

    if (!hasReceiverName) {
      ctx.addIssue({
        code: "custom",
        path: ["pix_receiver_name"],
        message: "Informe o nome do recebedor Pix.",
      });
    }

    if (!hasReceiverCity) {
      ctx.addIssue({
        code: "custom",
        path: ["pix_receiver_city"],
        message: "Informe a cidade do recebedor Pix.",
      });
    }

    const normalizedName = hasReceiverName
      ? normalizeEmvText(data.pix_receiver_name, 25)
      : "";
    const normalizedCity = hasReceiverCity
      ? normalizeEmvText(data.pix_receiver_city, 15)
      : "";

    if (hasReceiverName && !normalizedName) {
      ctx.addIssue({
        code: "custom",
        path: ["pix_receiver_name"],
        message:
          "O nome do recebedor Pix precisa conter letras ou números válidos no padrão EMV.",
      });
    }

    if (hasReceiverCity && !normalizedCity) {
      ctx.addIssue({
        code: "custom",
        path: ["pix_receiver_city"],
        message:
          "A cidade do recebedor Pix precisa conter letras ou números válidos no padrão EMV.",
      });
    }

    if (
      !hasPixKey ||
      !hasReceiverName ||
      !hasReceiverCity ||
      !normalizedName ||
      !normalizedCity
    ) {
      return;
    }

    try {
      generatePixBrCode({
        pixKey: data.pix_key,
        receiverName: data.pix_receiver_name,
        receiverCity: data.pix_receiver_city,
        amount: 1,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Os dados Pix informados não são válidos para gerar o BR Code.";
      const lower = message.toLowerCase();
      const targetPath = lower.includes("nome")
        ? "pix_receiver_name"
        : lower.includes("cidade")
          ? "pix_receiver_city"
          : "pix_key";

      ctx.addIssue({
        code: "custom",
        path: [targetPath],
        message,
      });
    }
  });

export type SiteSettingsInput = z.input<typeof siteSettingsSchema>;
export type SiteSettingsParsed = z.output<typeof siteSettingsSchema>;

export function isPixSettingsComplete(
  data: Pick<
    SiteSettingsAdmin,
    "pix_key" | "pix_receiver_name" | "pix_receiver_city"
  >
): boolean {
  const pixKey = data.pix_key?.trim() ?? "";
  const receiverName = data.pix_receiver_name?.trim() ?? "";
  const receiverCity = data.pix_receiver_city?.trim() ?? "";

  if (!pixKey || !receiverName || !receiverCity) {
    return false;
  }

  if (!normalizeEmvText(receiverName, 25) || !normalizeEmvText(receiverCity, 15)) {
    return false;
  }

  try {
    generatePixBrCode({
      pixKey,
      receiverName,
      receiverCity,
      amount: 1,
    });
    return true;
  } catch {
    return false;
  }
}
