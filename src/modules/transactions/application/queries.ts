// Leituras de movimentações para as páginas (Server Components). Sempre atrás de requireUser().
import { requireUser } from "@/modules/auth";
import { addMonthsToYearMonth, todayInAppTimeZone, type YearMonth } from "@/shared/lib/dates";

import { compareMonths, type MonthComparison } from "../domain/comparison";
import { parseTransactionFilters, type TransactionFilters } from "../domain/filters";
import {
  monthlyResult,
  type MonthlyCategoryTotal,
  type MonthlySummary,
} from "../domain/monthly-summary";
import { comparisonWindow, type ComparisonWindow } from "../domain/periods";
import type { Transaction } from "../domain/transaction";
import {
  getTransaction,
  listMonthlyTotals,
  listRecentTransactions,
  listTransactions,
  totalsBetween,
  transactionTotals,
  type Totals,
} from "../infrastructure/transaction-repository";
import { transactionIdSchema } from "../schemas";

export type TransactionList = {
  filters: TransactionFilters;
  items: Transaction[];
  hasMore: boolean;
  totals: Totals;
  /** Receitas − despesas do conjunto filtrado (só o que foi registrado). */
  result: ReturnType<typeof monthlyResult>;
};

export async function getTransactionList(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<TransactionList> {
  const user = await requireUser();
  const filters = parseTransactionFilters(searchParams, todayInAppTimeZone());
  const [page, totals] = await Promise.all([
    listTransactions(user.id, filters),
    transactionTotals(filters),
  ]);
  return {
    filters,
    ...page,
    totals,
    result: monthlyResult(totals.income.total, totals.expense.total),
  };
}

/** Totais por mês, tipo e categoria de `from` a `to` (inclusive). */
export async function getMonthlyTotals(
  from: YearMonth,
  to: YearMonth,
): Promise<MonthlyCategoryTotal[]> {
  const user = await requireUser();
  return listMonthlyTotals(user.id, from, to);
}

/** As últimas movimentações registradas (qualquer mês). */
export async function getRecentTransactions(limit: number): Promise<Transaction[]> {
  const user = await requireUser();
  return listRecentTransactions(user.id, Math.min(Math.max(1, limit), 50));
}

export type MonthComparisonData = {
  window: ComparisonWindow;
  current: MonthlySummary;
  previous: MonthlySummary;
  comparison: MonthComparison;
};

function summaryOf(month: YearMonth, totals: Totals): MonthlySummary {
  return {
    month,
    income: totals.income.total,
    expense: totals.expense.total,
    result: monthlyResult(totals.income.total, totals.expense.total),
  };
}

/**
 * Receitas, despesas e resultado do mês comparados com o mês anterior. No mês em andamento
 * compara o mesmo trecho (dia 1 até hoje) dos dois meses; nos outros, os meses inteiros.
 */
export async function getMonthComparison(month: YearMonth): Promise<MonthComparisonData> {
  await requireUser();
  const window = comparisonWindow(month, todayInAppTimeZone());
  const [current, previous] = await Promise.all([
    totalsBetween(window.current.from, window.current.to),
    totalsBetween(window.previous.from, window.previous.to),
  ]);
  const currentSummary = summaryOf(month, current);
  const previousSummary = summaryOf(addMonthsToYearMonth(month, -1), previous);
  return {
    window,
    current: currentSummary,
    previous: previousSummary,
    comparison: compareMonths(currentSummary, previousSummary),
  };
}

/** Uma movimentação do usuário, ou null (inexistente ou de outra pessoa: a RLS não mostra). */
export async function getTransactionById(id: string): Promise<Transaction | null> {
  const user = await requireUser();
  const parsed = transactionIdSchema.safeParse(id);
  if (!parsed.success) return null;
  return getTransaction(user.id, parsed.data);
}
