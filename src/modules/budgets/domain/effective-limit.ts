// Limites recorrentes até serem alterados (decisão de 2026-12-10).
//
// Cada entrada diz "a partir de startsMonth, o limite é amount" (amount nulo = sem limite a
// partir dali). O limite de um mês é o da entrada com o maior startsMonth <= mês. Como o banco
// recusa mexer em entradas de meses anteriores (private.guard_budget_history), o limite de um
// mês passado nunca muda depois que o mês acaba.
import type { YearMonth } from "@/shared/lib/dates";
import type { Cents } from "@/shared/lib/money";

export type BudgetEntry = {
  categoryId: string;
  startsMonth: YearMonth;
  amount: Cents | null;
};

/** Limite da categoria no mês; `null` = sem limite (nenhuma entrada ou entrada sem valor). */
export function effectiveLimit(
  entries: readonly BudgetEntry[],
  categoryId: string,
  month: YearMonth,
): Cents | null {
  let best: BudgetEntry | undefined;
  for (const entry of entries) {
    if (entry.categoryId !== categoryId || entry.startsMonth > month) continue;
    if (!best || entry.startsMonth > best.startsMonth) best = entry;
  }
  return best?.amount ?? null;
}

/**
 * Mês da entrada que uma mudança de limite feita em `currentMonth` deve criar ou ajustar.
 * Mudanças valem do mês atual em diante; um mês anterior é recusado (o banco também recusa).
 */
export function budgetChangeMonth(currentMonth: YearMonth, requested?: YearMonth): YearMonth {
  if (requested === undefined) return currentMonth;
  if (requested < currentMonth) {
    throw new RangeError("Limites de meses anteriores não podem ser alterados.");
  }
  return requested;
}
