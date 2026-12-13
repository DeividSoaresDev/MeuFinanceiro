// Filtros da lista de movimentações, lidos e escritos na URL (?mes=, ?de=&ate=, ?tipo=,
// ?categoria=, ?busca=, ?limite=). A URL é a fonte da verdade: dá para voltar, recarregar e
// compartilhar a consulta. Valores inválidos são ignorados (caem no padrão), nunca quebram.
import {
  addMonthsToYearMonth,
  firstDayOfMonth,
  isIsoDate,
  isYearMonth,
  lastDayOfMonth,
  yearMonthOf,
  type IsoDate,
  type YearMonth,
} from "@/shared/lib/dates";

import type { TransactionKind } from "./monthly-summary";
import { MAX_TRANSACTION_DATE, MIN_TRANSACTION_DATE } from "./transaction";

export const PAGE_SIZE = 50;
export const MAX_LIMIT = 1000;
export const SEARCH_MAX_LENGTH = 80;

export type Period =
  { type: "month"; month: YearMonth } | { type: "range"; from: IsoDate; to: IsoDate };

export type TransactionFilters = {
  period: Period;
  kind: TransactionKind | null;
  categoryId: string | null;
  search: string | null;
  /** Quantas linhas mostrar (cresce de PAGE_SIZE em PAGE_SIZE com "Mostrar mais"). */
  limit: number;
};

type Params = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KIND_PARAM: Record<string, TransactionKind> = { receita: "income", despesa: "expense" };
const KIND_TO_PARAM: Record<TransactionKind, string> = { income: "receita", expense: "despesa" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function clampDate(value: IsoDate): IsoDate {
  if (value < MIN_TRANSACTION_DATE) return MIN_TRANSACTION_DATE;
  if (value > MAX_TRANSACTION_DATE) return MAX_TRANSACTION_DATE;
  return value;
}

/** Texto de busca normalizado (sem controle, espaços simples, até 80 caracteres) ou null. */
export function normalizeSearch(value: string | undefined): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SEARCH_MAX_LENGTH)
    .trim();
  return cleaned === "" ? null : cleaned;
}

export function parseTransactionFilters(params: Params, today: IsoDate): TransactionFilters {
  const from = first(params.de);
  const to = first(params.ate);
  const month = first(params.mes);

  let period: Period;
  if (isIsoDate(from) && isIsoDate(to)) {
    const [start, end] = from <= to ? [from, to] : [to, from];
    period = { type: "range", from: clampDate(start), to: clampDate(end) };
  } else if (isYearMonth(month)) {
    period = { type: "month", month };
  } else {
    period = { type: "month", month: yearMonthOf(today) };
  }

  const kind = KIND_PARAM[first(params.tipo) ?? ""] ?? null;
  const category = first(params.categoria);
  const limitRaw = Number(first(params.limite));
  const limit =
    Number.isInteger(limitRaw) && limitRaw > 0
      ? Math.min(Math.ceil(limitRaw / PAGE_SIZE) * PAGE_SIZE, MAX_LIMIT)
      : PAGE_SIZE;

  return {
    period,
    kind,
    categoryId: category && UUID.test(category) ? category.toLowerCase() : null,
    search: normalizeSearch(first(params.busca)),
    limit,
  };
}

/** Primeiro e último dia do período (inclusive). */
export function periodBounds(period: Period): { from: IsoDate; to: IsoDate } {
  return period.type === "month"
    ? { from: firstDayOfMonth(period.month), to: lastDayOfMonth(period.month) }
    : { from: period.from, to: period.to };
}

/** Mesmo filtro, mês anterior/seguinte (só faz sentido para período mensal). */
export function shiftMonth(filters: TransactionFilters, months: number): TransactionFilters {
  if (filters.period.type !== "month") return filters;
  return {
    ...filters,
    period: { type: "month", month: addMonthsToYearMonth(filters.period.month, months) },
    limit: PAGE_SIZE,
  };
}

/** Serializa os filtros para a URL (só o que difere do padrão). */
export function filtersToSearchParams(filters: TransactionFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.period.type === "month") params.set("mes", filters.period.month);
  else {
    params.set("de", filters.period.from);
    params.set("ate", filters.period.to);
  }
  if (filters.kind) params.set("tipo", KIND_TO_PARAM[filters.kind]);
  if (filters.categoryId) params.set("categoria", filters.categoryId);
  if (filters.search) params.set("busca", filters.search);
  if (filters.limit !== PAGE_SIZE) params.set("limite", String(filters.limit));
  return params;
}

export const TRANSACTIONS_PATH = "/movimentacoes";

/**
 * Endereço da lista com estes filtros. Função pura (não fica no componente cliente) para que
 * Server Components — a lista, o painel e o histórico — possam montar os mesmos links.
 */
export function transactionsHref(filters: TransactionFilters): string {
  const query = filtersToSearchParams(filters).toString();
  return query ? `${TRANSACTIONS_PATH}?${query}` : TRANSACTIONS_PATH;
}

/** Lista de um mês, opcionalmente só de um tipo e de uma categoria (links do painel e histórico). */
export function monthTransactionsHref(
  month: YearMonth,
  options: { kind?: TransactionKind; categoryId?: string } = {},
): string {
  return transactionsHref({
    period: { type: "month", month },
    kind: options.kind ?? null,
    categoryId: options.categoryId ?? null,
    search: null,
    limit: PAGE_SIZE,
  });
}

/** Há algum filtro além do período? (para mostrar "Limpar filtros"). */
export function hasExtraFilters(filters: TransactionFilters): boolean {
  return filters.kind !== null || filters.categoryId !== null || filters.search !== null;
}
