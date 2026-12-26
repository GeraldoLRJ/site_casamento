import { z } from "zod";

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalDescriptionSchema = z.preprocess((value) => {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}, z.string().max(1000, "A descrição deve ter no máximo 1000 caracteres.").nullable().default(null));

function optionalHttpUrlSchema(label: string) {
  return z.preprocess(
    (value) => {
      if (typeof value !== "string") return value ?? null;
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    },
    z
      .string()
      .max(2048, `${label} excede o tamanho máximo permitido.`)
      .refine(
        isValidHttpUrl,
        `${label} deve ser uma URL válida iniciando com http:// ou https://.`
      )
      .nullable()
      .default(null)
  );
}

export const giftIdSchema = z.uuid("Identificador de presente inválido.");

export const giftSchema = z.object({
  title: z
    .string({ message: "Informe o título do presente." })
    .trim()
    .min(2, "O título deve ter pelo menos 2 caracteres.")
    .max(120, "O título deve ter no máximo 120 caracteres."),
  description: optionalDescriptionSchema,
  store_url: optionalHttpUrlSchema("O link da loja"),
  image_url: optionalHttpUrlSchema("A URL da imagem"),
  target_amount: z
    .number({ message: "Informe um valor alvo válido." })
    .finite("Informe um valor alvo válido.")
    .gt(0, "O valor alvo deve ser maior que zero.")
    .max(1000000, "O valor alvo não pode ultrapassar R$ 1.000.000,00.")
    .transform((value) => Math.round(value * 100) / 100)
    .refine(
      (value) => value > 0,
      "O valor alvo deve ser de pelo menos R$ 0,01."
    ),
  sort_order: z
    .number({ message: "Informe uma ordem numérica válida." })
    .finite("Informe uma ordem numérica válida.")
    .int("A ordem de exibição deve ser um número inteiro.")
    .min(0, "A ordem deve ser maior ou igual a zero.")
    .max(9999, "A ordem deve ser no máximo 9999.")
    .default(0),
  is_published: z.boolean().default(true),
});

export type GiftFormInput = z.input<typeof giftSchema>;
export type GiftValidatedData = z.output<typeof giftSchema>;

export function extractGiftFieldErrors(
  error: z.ZodError
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
