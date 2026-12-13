"use server";

// Server Actions de limites. Validar (Zod) → autorizar (requireUser) → regras (planBudgetChange)
// → repositório → revalidar. A mudança vale do mês atual (São Paulo) em diante; o banco recusa
// mexer em meses anteriores, e a FK composta só aceita categoria de despesa do próprio usuário.
import { revalidatePath } from "next/cache";

import { requireUser } from "@/modules/auth";
import { getAllCategories } from "@/modules/categories";
import { formFailure, validationFailure, type ActionResult } from "@/shared/lib/action-result";
import { todayInAppTimeZone, yearMonthOf } from "@/shared/lib/dates";
import { formatMoney, type Cents } from "@/shared/lib/money";

import { planBudgetChange } from "../domain/budget-plan";
import {
  deleteBudget,
  insertBudget,
  listBudgetEntries,
  updateBudgetAmount,
  type WriteResult,
} from "../infrastructure/budget-repository";
import { removeBudgetSchema, setBudgetSchema } from "../schemas";

const INVALID_CATEGORY = "Escolha uma categoria de despesa.";
const GENERIC = "Não foi possível salvar o limite. Tente de novo.";

/** A categoria precisa ser de despesa, do usuário e (para definir limite) estar ativa. */
async function expenseCategory(categoryId: string, requireActive: boolean) {
  const category = (await getAllCategories()).find((c) => c.id === categoryId);
  if (!category || category.kind !== "expense") return null;
  if (requireActive && category.archived) return null;
  return category;
}

function failureFor(result: Extract<WriteResult, { ok: false }>): ActionResult {
  if (result.reason === "foreign-key") return formFailure(INVALID_CATEGORY);
  if (result.reason === "check") {
    // Recusa do banco: limite de mês anterior (ex.: a virada do mês aconteceu durante a edição).
    return formFailure("O mês mudou enquanto você editava. Recarregue a página e tente de novo.");
  }
  return formFailure(GENERIC);
}

async function applyChange(
  userId: string,
  categoryId: string,
  amount: Cents | null,
): Promise<WriteResult | "unchanged"> {
  const currentMonth = yearMonthOf(todayInAppTimeZone());
  const entries = await listBudgetEntries(userId);
  const write = planBudgetChange(entries, categoryId, currentMonth, amount);
  switch (write.type) {
    case "none":
      return "unchanged";
    case "insert": {
      const result = await insertBudget(userId, categoryId, write.startsMonth, write.amount);
      // Outra aba criou a mesma entrada ao mesmo tempo: ajusta em vez de falhar.
      if (!result.ok && result.reason === "unique") {
        return updateBudgetAmount(userId, categoryId, write.startsMonth, write.amount);
      }
      return result;
    }
    case "update":
      return updateBudgetAmount(userId, categoryId, write.startsMonth, write.amount);
    case "delete":
      return deleteBudget(userId, categoryId, write.startsMonth);
  }
}

function revalidateAll() {
  // Limites aparecem no planejamento e no painel.
  revalidatePath("/", "layout");
}

export async function setBudgetAction(input: unknown): Promise<ActionResult> {
  const parsed = setBudgetSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireUser();

  const category = await expenseCategory(parsed.data.categoryId, true);
  if (!category) return formFailure(INVALID_CATEGORY);

  const result = await applyChange(user.id, category.id, parsed.data.amount);
  if (result !== "unchanged" && !result.ok) return failureFor(result);

  revalidateAll();
  return {
    ok: true,
    message: `Limite de ${category.name}: ${formatMoney(parsed.data.amount)} por mês, a partir deste mês.`,
  };
}

export async function removeBudgetAction(input: unknown): Promise<ActionResult> {
  const parsed = removeBudgetSchema.safeParse(input);
  if (!parsed.success) return formFailure(INVALID_CATEGORY);
  const user = await requireUser();

  const category = await expenseCategory(parsed.data.categoryId, false);
  if (!category) return formFailure(INVALID_CATEGORY);

  const result = await applyChange(user.id, category.id, null);
  if (result !== "unchanged" && !result.ok) return failureFor(result);

  revalidateAll();
  return { ok: true, message: `${category.name} ficou sem limite a partir deste mês.` };
}
