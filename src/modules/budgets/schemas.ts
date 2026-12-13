// Validação dos limites (mesmo schema no navegador e na Server Action).
// Não importa de outros módulos: este arquivo também vai para o navegador.
import { z } from "zod";

import { parseMoney, toCents, type Cents } from "@/shared/lib/money";

/** Teto igual ao CHECK do banco (budgets_amount_check): R$ 1 bilhão. */
export const MAX_BUDGET_AMOUNT = toCents(100_000_000_000);

/** Limite digitado ("1.500", "800,50") → centavos positivos. */
export const limitAmountSchema = z
  .string({ error: "Informe o limite." })
  .transform((text, ctx): Cents => {
    if (text.trim() === "") {
      ctx.addIssue({ code: "custom", message: "Informe o limite." });
      return z.NEVER;
    }
    const cents = parseMoney(text);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use, por exemplo, 800,00." });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: "custom", message: "O limite deve ser maior que zero." });
      return z.NEVER;
    }
    if (cents > MAX_BUDGET_AMOUNT) {
      ctx.addIssue({ code: "custom", message: "Valor acima do permitido (R$ 1 bilhão)." });
      return z.NEVER;
    }
    return cents;
  });

const categoryIdSchema = z.uuid({ error: "Categoria inválida." });

export const setBudgetSchema = z.object({
  categoryId: categoryIdSchema,
  amount: limitAmountSchema,
});

export const removeBudgetSchema = z.object({ categoryId: categoryIdSchema });

export type SetBudgetValues = z.input<typeof setBudgetSchema>;
