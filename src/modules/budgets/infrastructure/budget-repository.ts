// Acesso a public.budgets. Sempre com o cliente da sessão (RLS); filtro por user_id redundante
// de propósito. O banco recusa (private.guard_budget_history) qualquer escrita em meses
// anteriores ao atual: essa recusa volta como `check`.
import { toYearMonth, type YearMonth } from "@/shared/lib/dates";
import { DataAccessError, dbErrorKind, type DbErrorKind } from "@/shared/lib/db-errors";
import { toCents, type Cents } from "@/shared/lib/money";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

import type { BudgetEntry } from "../domain/effective-limit";

export type WriteResult = { ok: true } | { ok: false; reason: DbErrorKind };

function writeResult(error: { code?: string | null } | null, operation: string): WriteResult {
  const kind = dbErrorKind(error);
  if (kind === null) return { ok: true };
  if (kind === "other") throw new DataAccessError(operation, kind, error?.code);
  return { ok: false, reason: kind };
}

/** Todas as entradas de limite do usuário (poucas: uma por categoria e mudança de mês). */
export async function listBudgetEntries(userId: string): Promise<BudgetEntry[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("budgets")
    .select("category_id, starts_month, amount")
    .eq("user_id", userId)
    .order("category_id")
    .order("starts_month");
  if (error) throw new DataAccessError("listar limites", dbErrorKind(error), error.code);
  return data.map((row) => ({
    categoryId: row.category_id,
    startsMonth: toYearMonth(row.starts_month),
    amount: row.amount === null ? null : toCents(row.amount),
  }));
}

export async function insertBudget(
  userId: string,
  categoryId: string,
  startsMonth: YearMonth,
  amount: Cents | null,
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("budgets").insert({
    user_id: userId,
    category_id: categoryId,
    starts_month: startsMonth,
    amount,
  });
  return writeResult(error, "definir limite");
}

export async function updateBudgetAmount(
  userId: string,
  categoryId: string,
  startsMonth: YearMonth,
  amount: Cents | null,
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("budgets")
    .update({ amount })
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .eq("starts_month", startsMonth)
    .select("id");
  const result = writeResult(error, "alterar limite");
  if (result.ok && data?.length === 0) return { ok: false, reason: "not-found" };
  return result;
}

export async function deleteBudget(
  userId: string,
  categoryId: string,
  startsMonth: YearMonth,
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("user_id", userId)
    .eq("category_id", categoryId)
    .eq("starts_month", startsMonth);
  return writeResult(error, "remover limite");
}
