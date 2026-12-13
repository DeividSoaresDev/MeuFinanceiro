// Períodos do painel e do histórico: sequência de meses, janela de comparação com o mês anterior
// e séries mensais. Funções puras sobre YearMonth/IsoDate (sem Date, sem fuso).
import {
  addMonthsToYearMonth,
  clampedIsoDate,
  firstDayOfMonth,
  isYearMonth,
  lastDayOfMonth,
  parseIsoDate,
  parseYearMonth,
  yearMonthOf,
  type IsoDate,
  type YearMonth,
} from "@/shared/lib/dates";
import { type Cents, ZERO_CENTS, sum } from "@/shared/lib/money";

import {
  monthlySummary,
  type MonthlyCategoryTotal,
  type MonthlySummary,
  type TransactionKind,
} from "./monthly-summary";

const MIN_MONTH = "2000-01";
const MAX_MONTH = "2099-12";

/**
 * Mês vindo da URL (?mes=AAAA-MM). Valor ausente, inválido ou fora de 2000–2099 (os limites das
 * datas de movimentação) cai no padrão, nunca quebra a página.
 */
export function monthFromParam(value: unknown, fallback: YearMonth): YearMonth {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!isYearMonth(raw) || raw < MIN_MONTH || raw > MAX_MONTH) return fallback;
  return raw;
}

/** Os `count` meses que terminam em `end`, do mais antigo para o mais recente. */
export function recentMonths(end: YearMonth, count: number): YearMonth[] {
  if (!Number.isInteger(count) || count < 1) throw new RangeError("count deve ser ≥ 1.");
  return Array.from({ length: count }, (_, i) => addMonthsToYearMonth(end, i - (count - 1)));
}

export type DateRange = { from: IsoDate; to: IsoDate };

export type ComparisonWindow = {
  current: DateRange;
  previous: DateRange;
  /**
   * Mês em andamento: compara do dia 1 até hoje com o mesmo trecho do mês anterior (o mês
   * anterior inteiro favoreceria sempre o passado). `untilDay` é o último dia comparado.
   */
  partial: boolean;
  untilDay: number;
};

/**
 * Janela de comparação de `month` com o mês anterior.
 * - Mês atual: dia 1 até hoje × dia 1 até o mesmo dia do mês anterior (limitado ao fim dele).
 * - Mês passado (ou futuro): mês inteiro × mês anterior inteiro.
 */
export function comparisonWindow(month: YearMonth, today: IsoDate): ComparisonWindow {
  const previousMonth = addMonthsToYearMonth(month, -1);
  if (month === yearMonthOf(today)) {
    const { day } = parseIsoDate(today);
    const { year, month: m } = parseYearMonth(previousMonth);
    return {
      current: { from: firstDayOfMonth(month), to: today },
      previous: { from: firstDayOfMonth(previousMonth), to: clampedIsoDate(year, m, day) },
      partial: true,
      untilDay: day,
    };
  }
  return {
    current: { from: firstDayOfMonth(month), to: lastDayOfMonth(month) },
    previous: { from: firstDayOfMonth(previousMonth), to: lastDayOfMonth(previousMonth) },
    partial: false,
    untilDay: parseIsoDate(lastDayOfMonth(month)).day,
  };
}

/** Receitas, despesas e resultado de cada mês pedido, na mesma ordem (meses sem lançamento = 0). */
export function monthlySeries(
  rows: readonly MonthlyCategoryTotal[],
  months: readonly YearMonth[],
): MonthlySummary[] {
  return months.map((month) => monthlySummary(rows, month));
}

export type CategoryTotal = {
  categoryId: string;
  total: Cents;
  transactionCount: number;
  /** Fatia inteira (arredondada para baixo) do total do tipo; 0 quando o total é zero. */
  share: number;
};

/**
 * Totais por categoria de um tipo, somando todas as linhas recebidas (o chamador escolhe os
 * meses), do maior para o menor; empate pelo id, para ordem estável.
 */
export function totalsByCategory(
  rows: readonly MonthlyCategoryTotal[],
  kind: TransactionKind,
): CategoryTotal[] {
  const byCategory = new Map<string, { total: Cents[]; count: number }>();
  for (const row of rows) {
    if (row.kind !== kind) continue;
    const entry = byCategory.get(row.categoryId) ?? { total: [], count: 0 };
    entry.total.push(row.total);
    entry.count += row.transactionCount;
    byCategory.set(row.categoryId, entry);
  }
  const totals = [...byCategory.entries()].map(([categoryId, entry]) => ({
    categoryId,
    total: sum(entry.total),
    transactionCount: entry.count,
  }));
  const grand = sum(totals.map((t) => t.total));
  return totals
    .map((t) => ({
      ...t,
      share: grand > ZERO_CENTS ? Number((BigInt(t.total) * 100n) / BigInt(grand)) : 0,
    }))
    .sort((a, b) => b.total - a.total || a.categoryId.localeCompare(b.categoryId));
}
