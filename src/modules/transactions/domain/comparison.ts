// Comparação de um mês com outro (ex.: com o mês anterior, no painel e no histórico).
import { type Cents, percentOf, subtract } from "@/shared/lib/money";

import type { MonthlySummary } from "./monthly-summary";

export type Change = {
  current: Cents;
  previous: Cents;
  /** current − previous. */
  difference: Cents;
  /**
   * Variação percentual inteira (arredondada para baixo) sobre o valor anterior. `null` quando
   * o anterior é zero ou negativo: não há base para um percentual que faça sentido.
   */
  percent: number | null;
};

export function change(current: Cents, previous: Cents): Change {
  const difference = subtract(current, previous);
  return {
    current,
    previous,
    difference,
    percent: previous > 0 ? percentOf(difference, previous) : null,
  };
}

export type MonthComparison = { income: Change; expense: Change; result: Change };

export function compareMonths(current: MonthlySummary, previous: MonthlySummary): MonthComparison {
  return {
    income: change(current.income, previous.income),
    expense: change(current.expense, previous.expense),
    result: change(current.result, previous.result),
  };
}
