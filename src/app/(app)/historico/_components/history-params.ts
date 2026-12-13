// Parâmetros do histórico na URL (?ate=AAAA-MM&meses=6|12&categoria=…&a=AAAA-MM&b=AAAA-MM).
// Valores inválidos caem no padrão; meses futuros são limitados ao mês atual.
import { monthFromParam } from "@/modules/transactions";
import { addMonthsToYearMonth, type YearMonth } from "@/shared/lib/dates";

export const PERIOD_OPTIONS = [3, 6, 12] as const;
export type PeriodLength = (typeof PERIOD_OPTIONS)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HistoryParams = {
  end: YearMonth;
  length: PeriodLength;
  categoryId: string | null;
  compareA: YearMonth;
  compareB: YearMonth;
};

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseHistoryParams(raw: Raw, currentMonth: YearMonth): HistoryParams {
  const cap = (m: YearMonth) => (m > currentMonth ? currentMonth : m);
  const end = cap(monthFromParam(raw.ate, currentMonth));
  const lengthRaw = Number(first(raw.meses));
  const length = (PERIOD_OPTIONS as readonly number[]).includes(lengthRaw)
    ? (lengthRaw as PeriodLength)
    : 12;
  const category = first(raw.categoria);
  const compareA = cap(monthFromParam(raw.a, end));
  const compareB = cap(monthFromParam(raw.b, addMonthsToYearMonth(compareA, -1)));
  return {
    end,
    length,
    categoryId: category && UUID.test(category) ? category.toLowerCase() : null,
    compareA,
    compareB,
  };
}

export function historyHref(params: HistoryParams, currentMonth: YearMonth): string {
  const query = new URLSearchParams();
  if (params.end !== currentMonth) query.set("ate", params.end);
  if (params.length !== 12) query.set("meses", String(params.length));
  if (params.categoryId) query.set("categoria", params.categoryId);
  const text = query.toString();
  return text ? `/historico?${text}` : "/historico";
}
