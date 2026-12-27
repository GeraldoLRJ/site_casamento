import { z } from "zod";

export const contributionIdSchema = z.uuid(
  "Identificador de contribuição inválido."
);

export const submitContributionSchema = z.object({
  giftId: z.uuid("Presente inválido."),
  guestName: z
    .string({ error: "Informe seu nome." })
    .trim()
    .min(2, "Por favor, informe seu nome (mínimo 2 caracteres).")
    .max(120, "O nome pode ter no máximo 120 caracteres."),
  guestMessage: z
    .string()
    .trim()
    .max(500, "A mensagem pode ter no máximo 500 caracteres.")
    .optional()
    .transform((value) => (value ? value : "")),
  amount: z
    .number({ error: "Informe um valor válido." })
    .finite("Informe um valor válido.")
    .positive("O valor da contribuição deve ser maior que zero.")
    .max(1000000, "Valor acima do limite permitido.")
    .transform((value) => Math.round(value * 100) / 100),
  paymentMethod: z.enum(["pix", "store_purchase"]).default("pix"),
});

export type SubmitContributionSchemaInput = z.input<
  typeof submitContributionSchema
>;
export type SubmitContributionSchemaOutput = z.output<
  typeof submitContributionSchema
>;
