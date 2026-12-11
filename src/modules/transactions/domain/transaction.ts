// Movimentação (receita ou despesa) e seus limites de validação, iguais aos CHECKs do banco
// (supabase/migrations/…_transactions.sql).
import type { IsoDate } from "@/shared/lib/dates";
import { type Cents, toCents } from "@/shared/lib/money";

import type { TransactionKind } from "./monthly-summary";

export type Transaction = {
  id: string;
  kind: TransactionKind;
  /** Sempre positivo; o tipo define se entra como receita ou despesa. */
  amount: Cents;
  description: string | null;
  categoryId: string;
  occurredOn: IsoDate;
};

/** Teto por lançamento: R$ 1 bilhão (barra erro de digitação; igual ao CHECK do banco). */
export const MAX_TRANSACTION_AMOUNT = toCents(100_000_000_000);
export const DESCRIPTION_MAX_LENGTH = 120;
export const MIN_TRANSACTION_DATE = "2000-01-01" as IsoDate;
export const MAX_TRANSACTION_DATE = "2099-12-31" as IsoDate;

export const TRANSACTION_KIND_LABEL: Record<TransactionKind, string> = {
  expense: "Despesa",
  income: "Receita",
};

/** Agrupa por data (mais recente primeiro), mantendo a ordem recebida dentro de cada dia. */
export function groupByDate<T extends Pick<Transaction, "occurredOn">>(
  items: readonly T[],
): { date: IsoDate; items: T[] }[] {
  const groups = new Map<IsoDate, T[]>();
  for (const item of items) {
    const list = groups.get(item.occurredOn);
    if (list) list.push(item);
    else groups.set(item.occurredOn, [item]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([date, list]) => ({ date, items: list }));
}
