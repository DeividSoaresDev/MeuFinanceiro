// O que gravar quando a pessoa muda o limite de uma categoria (regras puras, testadas).
//
// Limites são recorrentes até serem alterados: cada entrada vale "a partir de startsMonth".
// Uma mudança feita no mês atual cria ou ajusta a entrada do mês atual; entradas de meses
// anteriores nunca são tocadas (o banco também recusa). Se o novo valor for igual ao que já
// valeria pelo histórico, a entrada do mês atual é desnecessária: é apagada (ou nem criada).
import { addMonthsToYearMonth, type YearMonth } from "@/shared/lib/dates";
import type { Cents } from "@/shared/lib/money";

import { effectiveLimit, type BudgetEntry } from "./effective-limit";

export type BudgetWrite =
  | { type: "insert"; startsMonth: YearMonth; amount: Cents | null }
  | { type: "update"; startsMonth: YearMonth; amount: Cents | null }
  | { type: "delete"; startsMonth: YearMonth }
  | { type: "none" };

/**
 * @param entries entradas do usuário (pode incluir outras categorias).
 * @param amount novo limite; `null` = sem limite a partir do mês atual.
 */
export function planBudgetChange(
  entries: readonly BudgetEntry[],
  categoryId: string,
  currentMonth: YearMonth,
  amount: Cents | null,
): BudgetWrite {
  const ofCategory = entries.filter((e) => e.categoryId === categoryId);
  const existing = ofCategory.find((e) => e.startsMonth === currentMonth);
  const inherited = effectiveLimit(ofCategory, categoryId, addMonthsToYearMonth(currentMonth, -1));

  if (amount === inherited) {
    return existing ? { type: "delete", startsMonth: currentMonth } : { type: "none" };
  }
  if (existing) {
    return existing.amount === amount
      ? { type: "none" }
      : { type: "update", startsMonth: currentMonth, amount };
  }
  return { type: "insert", startsMonth: currentMonth, amount };
}

/** Entradas de uma categoria, da mais recente para a mais antiga (histórico do limite). */
export function budgetHistory(entries: readonly BudgetEntry[], categoryId: string): BudgetEntry[] {
  return entries
    .filter((e) => e.categoryId === categoryId)
    .sort((a, b) => (a.startsMonth < b.startsMonth ? 1 : a.startsMonth > b.startsMonth ? -1 : 0));
}
