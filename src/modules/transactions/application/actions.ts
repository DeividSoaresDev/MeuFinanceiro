"use server";

// Server Actions de movimentações. Endpoints públicos: validar (Zod) → autorizar (requireUser)
// → regras → repositório → revalidar. A RLS e a FK composta no banco são a última barreira
// (categoria do mesmo usuário e do mesmo tipo).
import { revalidatePath } from "next/cache";

import { requireUser } from "@/modules/auth";
import { getAllCategories } from "@/modules/categories";
import { formFailure, validationFailure, type ActionResult } from "@/shared/lib/action-result";
import { formatMoney } from "@/shared/lib/money";

import { TRANSACTION_KIND_LABEL } from "../domain/transaction";
import {
  deleteTransaction,
  getTransaction,
  insertTransaction,
  updateTransaction,
  type WriteResult,
} from "../infrastructure/transaction-repository";
import {
  transactionIdSchema,
  transactionSchema,
  updateTransactionSchema,
  type TransactionInput,
} from "../schemas";

const NOT_FOUND = "Movimentação não encontrada. Ela pode ter sido excluída em outro aparelho.";
const INVALID_CATEGORY = "Escolha uma categoria deste tipo.";
const GENERIC = "Não foi possível salvar. Tente de novo.";

function failureFor(result: Extract<WriteResult, { ok: false }>): ActionResult {
  switch (result.reason) {
    case "foreign-key":
      return formFailure(INVALID_CATEGORY, { categoryId: INVALID_CATEGORY });
    case "not-found":
      return formFailure(NOT_FOUND);
    default:
      return formFailure(GENERIC);
  }
}

/**
 * A categoria precisa existir, ser do mesmo tipo e estar ativa. Uma categoria arquivada só é
 * aceita se já era a da movimentação que está sendo editada (não muda o passado).
 */
async function checkCategory(
  input: TransactionInput,
  currentCategoryId?: string,
): Promise<ActionResult | null> {
  const category = (await getAllCategories()).find((c) => c.id === input.categoryId);
  if (!category || category.kind !== input.kind) {
    return formFailure(INVALID_CATEGORY, { categoryId: INVALID_CATEGORY });
  }
  if (category.archived && category.id !== currentCategoryId) {
    const message = "Esta categoria está arquivada. Escolha outra ou restaure-a em Categorias.";
    return formFailure(message, { categoryId: message });
  }
  return null;
}

function revalidateAll() {
  // Movimentações alimentam lista, painel e histórico: revalida a área logada.
  revalidatePath("/", "layout");
}

export async function createTransactionAction(input: unknown): Promise<ActionResult> {
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireUser();

  const invalid = await checkCategory(parsed.data);
  if (invalid) return invalid;

  const result = await insertTransaction(user.id, parsed.data);
  if (!result.ok) return failureFor(result);

  revalidateAll();
  return {
    ok: true,
    message: `${TRANSACTION_KIND_LABEL[parsed.data.kind]} de ${formatMoney(parsed.data.amount)} registrada.`,
  };
}

export async function updateTransactionAction(input: unknown): Promise<ActionResult> {
  const parsed = updateTransactionSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireUser();

  const current = await getTransaction(user.id, parsed.data.id);
  if (!current) return formFailure(NOT_FOUND);

  const invalid = await checkCategory(parsed.data, current.categoryId);
  if (invalid) return invalid;

  const result = await updateTransaction(user.id, parsed.data.id, parsed.data);
  if (!result.ok) return failureFor(result);

  revalidateAll();
  return { ok: true, message: "Movimentação atualizada." };
}

/** Exclusão definitiva (a interface confirma antes); o registro anterior fica no audit_log. */
export async function deleteTransactionAction(id: unknown): Promise<ActionResult> {
  const parsed = transactionIdSchema.safeParse(id);
  if (!parsed.success) return formFailure(NOT_FOUND);
  const user = await requireUser();

  const result = await deleteTransaction(user.id, parsed.data);
  if (!result.ok) return failureFor(result);

  revalidateAll();
  return { ok: true, message: "Movimentação excluída." };
}
