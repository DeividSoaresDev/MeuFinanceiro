// Validação do lançamento (mesmo schema no navegador e na Server Action).
// Campos essenciais: tipo, valor, categoria e data. Descrição opcional (1–120 quando preenchida).
import { z } from "zod";

import { isIsoDate, type IsoDate } from "@/shared/lib/dates";
import { parseMoney, type Cents } from "@/shared/lib/money";

import {
  DESCRIPTION_MAX_LENGTH,
  MAX_TRANSACTION_AMOUNT,
  MAX_TRANSACTION_DATE,
  MIN_TRANSACTION_DATE,
} from "./domain/transaction";

const CONTROL_CHARS = /\p{Cc}/u;

export const transactionKindSchema = z.enum(["income", "expense"], {
  error: "Escolha receita ou despesa.",
});

/** Valor digitado ("1.234,56", "89,9", "150") → centavos positivos, até R$ 1 bilhão. */
export const amountSchema = z
  .string({ error: "Informe o valor." })
  .transform((text, ctx): Cents => {
    if (text.trim() === "") {
      ctx.addIssue({ code: "custom", message: "Informe o valor." });
      return z.NEVER;
    }
    const cents = parseMoney(text);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use, por exemplo, 49,90." });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: "custom", message: "O valor deve ser maior que zero." });
      return z.NEVER;
    }
    if (cents > MAX_TRANSACTION_AMOUNT) {
      ctx.addIssue({ code: "custom", message: "Valor acima do permitido (R$ 1 bilhão)." });
      return z.NEVER;
    }
    return cents;
  });

export const occurredOnSchema = z
  .string({ error: "Informe a data." })
  .refine((value) => value !== "", { error: "Informe a data." })
  .refine(isIsoDate, { error: "Data inválida." })
  .refine((value) => value >= MIN_TRANSACTION_DATE && value <= MAX_TRANSACTION_DATE, {
    error: "Use uma data entre 2000 e 2099.",
  })
  .transform((value) => value as IsoDate);

/** Descrição opcional: vazia vira null; espaços nas pontas removidos e repetidos reduzidos. */
export const descriptionSchema = z
  .string()
  .optional()
  .transform((value) => {
    const cleaned = (value ?? "").trim().replace(/[^\S\n]+/g, " ");
    return cleaned === "" ? null : cleaned;
  })
  .pipe(
    z
      .string()
      .max(DESCRIPTION_MAX_LENGTH, { error: `Use no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.` })
      .refine((value) => !CONTROL_CHARS.test(value), { error: "Use apenas texto comum." })
      .nullable(),
  );

export const transactionIdSchema = z.uuid({ error: "Movimentação inválida." });

export const transactionSchema = z.object({
  kind: transactionKindSchema,
  amount: amountSchema,
  categoryId: z.uuid({ error: "Escolha uma categoria." }),
  occurredOn: occurredOnSchema,
  description: descriptionSchema,
});

export const updateTransactionSchema = transactionSchema.extend({ id: transactionIdSchema });

/** Schema do formulário (cliente): id presente só na edição. O servidor usa os dois acima. */
export const transactionFormSchema = transactionSchema.extend({
  id: transactionIdSchema.optional(),
});

export type TransactionFormValues = z.input<typeof transactionSchema>;
export type TransactionInput = z.output<typeof transactionSchema>;
