// Leituras de movimentações para as páginas (Server Components). Sempre atrás de requireUser().
import { requireUser } from "@/modules/auth";
import { todayInAppTimeZone } from "@/shared/lib/dates";

import { parseTransactionFilters, type TransactionFilters } from "../domain/filters";
import { monthlyResult } from "../domain/monthly-summary";
import type { Transaction } from "../domain/transaction";
import {
  getTransaction,
  listTransactions,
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

/** Uma movimentação do usuário, ou null (inexistente ou de outra pessoa: a RLS não mostra). */
export async function getTransactionById(id: string): Promise<Transaction | null> {
  const user = await requireUser();
  const parsed = transactionIdSchema.safeParse(id);
  if (!parsed.success) return null;
  return getTransaction(user.id, parsed.data);
}
