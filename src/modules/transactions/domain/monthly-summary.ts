// Totais do mês a partir dos lançamentos (linhas da view monthly_category_totals).
//
// Regra fundamental: Resultado do mês = receitas registradas do mês − despesas registradas do
// mês. Nada mais entra nessa conta; o valor nunca é guardado, sempre recalculado.
import type { YearMonth } from "@/shared/lib/dates";
import { type Cents, ZERO_CENTS, subtract, sum } from "@/shared/lib/money";

export type TransactionKind = "income" | "expense";

/** Uma linha de monthly_category_totals, já convertida (toCents, toYearMonth). */
export type MonthlyCategoryTotal = {
  month: YearMonth;
  kind: TransactionKind;
  categoryId: string;
  total: Cents;
  transactionCount: number;
};

export type MonthlySummary = {
  month: YearMonth;
  /** Receitas do mês. */
  income: Cents;
  /** Despesas do mês. */
  expense: Cents;
  /** Resultado do mês = receitas − despesas (pode ser negativo). */
  result: Cents;
};

/** Resultado do mês: exclusivamente receitas registradas − despesas registradas. */
export function monthlyResult(income: Cents, expense: Cents): Cents {
  return subtract(income, expense);
}

function totalOf(rows: readonly MonthlyCategoryTotal[], month: YearMonth, kind: TransactionKind) {
  return sum(rows.filter((r) => r.month === month && r.kind === kind).map((r) => r.total));
}

/** Receitas, despesas e resultado de um mês. Linhas de outros meses são ignoradas. */
export function monthlySummary(
  rows: readonly MonthlyCategoryTotal[],
  month: YearMonth,
): MonthlySummary {
  const income = totalOf(rows, month, "income");
  const expense = totalOf(rows, month, "expense");
  return { month, income, expense, result: monthlyResult(income, expense) };
}

export type CategorySpending = { categoryId: string; total: Cents; transactionCount: number };

/** Gastos por categoria no mês, do maior para o menor (empate: id, para ordem estável). */
export function expensesByCategory(
  rows: readonly MonthlyCategoryTotal[],
  month: YearMonth,
): CategorySpending[] {
  const byCategory = new Map<string, CategorySpending>();
  for (const row of rows) {
    if (row.month !== month || row.kind !== "expense") continue;
    const current = byCategory.get(row.categoryId) ?? {
      categoryId: row.categoryId,
      total: ZERO_CENTS,
      transactionCount: 0,
    };
    byCategory.set(row.categoryId, {
      categoryId: row.categoryId,
      total: sum([current.total, row.total]),
      transactionCount: current.transactionCount + row.transactionCount,
    });
  }
  return [...byCategory.values()].sort(
    (a, b) => b.total - a.total || a.categoryId.localeCompare(b.categoryId),
  );
}
