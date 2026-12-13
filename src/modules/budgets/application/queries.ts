// Leituras de limites para as páginas (Server Components). Sempre atrás de requireUser().
import { requireUser } from "@/modules/auth";
import { getAllCategories, type Category } from "@/modules/categories";
import { getMonthlyTotals } from "@/modules/transactions";
import { todayInAppTimeZone, yearMonthOf, type YearMonth } from "@/shared/lib/dates";
import { type Cents, sum } from "@/shared/lib/money";

import {
  budgetLines,
  byAttention,
  summarizeBudgets,
  type BudgetLine,
  type BudgetSummary,
} from "../domain/budget-overview";
import { listBudgetEntries } from "../infrastructure/budget-repository";

export type BudgetOverviewLine = BudgetLine & { category: Category };

export type BudgetOverview = {
  month: YearMonth;
  currentMonth: YearMonth;
  /** Só o mês atual aceita mudanças; meses anteriores são consulta. */
  editable: boolean;
  lines: BudgetOverviewLine[];
  summary: BudgetSummary;
};

/**
 * Limites de um mês para todas as categorias de despesa ativas, mais as arquivadas que tiveram
 * limite ou gasto naquele mês (o passado continua visível). Ordem: atenção primeiro.
 */
export async function getBudgetOverview(month: YearMonth): Promise<BudgetOverview> {
  const user = await requireUser();
  const currentMonth = yearMonthOf(todayInAppTimeZone());
  const [categories, entries, totals] = await Promise.all([
    getAllCategories(),
    listBudgetEntries(user.id),
    getMonthlyTotals(month, month),
  ]);

  const spentParts = new Map<string, Cents[]>();
  for (const row of totals) {
    if (row.kind !== "expense") continue;
    spentParts.set(row.categoryId, [...(spentParts.get(row.categoryId) ?? []), row.total]);
  }
  const spent = new Map([...spentParts].map(([id, values]) => [id, sum(values)]));

  const byId = new Map(categories.map((c) => [c.id, c]));
  const expense = categories.filter((c) => c.kind === "expense");
  const lines = budgetLines(
    expense.map((c) => c.id),
    entries,
    spent,
    month,
  )
    .filter((line) => {
      const category = byId.get(line.categoryId);
      return category && (!category.archived || line.limit !== null || line.spent > 0);
    })
    .map((line) => ({ ...line, category: byId.get(line.categoryId) as Category }))
    .sort(byAttention);

  return {
    month,
    currentMonth,
    editable: month === currentMonth,
    lines,
    summary: summarizeBudgets(lines),
  };
}
