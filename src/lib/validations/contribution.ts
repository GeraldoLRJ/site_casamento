import { z } from "zod";

export const contributionIdSchema = z.uuid(
  "Identificador de contribuição inválido."
);
