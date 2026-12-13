// Situação dos limites de um mês: para cada categoria de despesa, o limite que valia naquele mês,
// o gasto registrado e o nível de alerta. Funções puras.
import type { YearMonth } from "@/shared/lib/dates";
import { type Cents, ZERO_CENTS, sum } from "@/shared/lib/money";

import { budgetHistory } from "./budget-plan";
import { budgetStatus, type BudgetStatus } from "./budget-status";
import { effectiveLimit, type BudgetEntry } from "./effective-limit";

export type BudgetLine = {
  categoryId: string;
  /** Limite que vale no mês (null = sem limite). */
  limit: Cents | null;
  /** Despesas registradas na categoria no mês. */
  spent: Cents;
  /** null quando não há limite. */
  status: BudgetStatus | null;
  /** Entradas da categoria até o mês, da mais recente para a mais antiga. */
  history: BudgetEntry[];
};

export type BudgetSummary = {
  /** Categorias com limite no mês. */
  limited: number;
  warning: number;
  over: number;
  /** Soma dos limites do mês. */
  totalLimit: Cents;
  /** Gasto nas categorias que têm limite. */
  spentInLimited: Cents;
};

export function budgetLines(
  categoryIds: readonly string[],
  entries: readonly BudgetEntry[],
  spentByCategory: ReadonlyMap<string, Cents>,
  month: YearMonth,
): BudgetLine[] {
  return categoryIds.map((categoryId) => {
    const limit = effectiveLimit(entries, categoryId, month);
    const spent = spentByCategory.get(categoryId) ?? ZERO_CENTS;
    return {
      categoryId,
      limit,
      spent,
      status: limit === null ? null : budgetStatus(limit, spent),
      history: budgetHistory(entries, categoryId).filter((e) => e.startsMonth <= month),
    };
  });
}

export function summarizeBudgets(lines: readonly BudgetLine[]): BudgetSummary {
  const limited = lines.filter((l) => l.status !== null);
  return {
    limited: limited.length,
    warning: limited.filter((l) => l.status?.level === "warning").length,
    over: limited.filter((l) => l.status?.level === "over").length,
    totalLimit: sum(limited.map((l) => l.limit ?? ZERO_CENTS)),
    spentInLimited: sum(limited.map((l) => l.spent)),
  };
}

/** Ordem de atenção: ultrapassados, perto do limite, demais com limite, sem limite. */
export function byAttention(a: BudgetLine, b: BudgetLine): number {
  const rank = (l: BudgetLine) =>
    l.status === null ? 3 : l.status.level === "over" ? 0 : l.status.level === "warning" ? 1 : 2;
  return rank(a) - rank(b) || (b.status?.percent ?? 0) - (a.status?.percent ?? 0);
}
