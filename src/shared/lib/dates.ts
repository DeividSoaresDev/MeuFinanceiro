/**
 * Datas do MeuFinanceiro.
 *
 * Dois conceitos diferentes, que nunca se misturam:
 *
 * 1. INSTANTE (`Date`/`timestamptz`): um momento no tempo, ex.: quando um registro foi criado.
 * 2. DATA DE CALENDÁRIO (`IsoDate`, texto "YYYY-MM-DD"/`date` no banco): o dia da compra, o
 *    vencimento, a competência. Não tem hora nem fuso — "5 de março" é 5 de março em qualquer
 *    lugar. É representada como texto justamente para que nenhum fuso a desloque.
 *
 * O fuso de referência (America/Sao_Paulo) só entra na passagem de instante para data de
 * calendário: "que dia é agora (ou era naquele instante) no Brasil?".
 *
 * A aritmética de calendário (somar meses/dias, contar dias) é feita com números inteiros —
 * contagem de dias desde 1970-01-01 no calendário gregoriano —, sem objetos `Date`. Assim não
 * existe fuso nem horário de verão envolvido, e um dia nunca "pula" ou "volta".
 */
import { tz } from "@date-fns/tz";
import { format } from "date-fns";

export const APP_TIME_ZONE = "America/Sao_Paulo";

declare const isoDateBrand: unique symbol;
declare const yearMonthBrand: unique symbol;

/** Data de calendário no formato "YYYY-MM-DD". */
export type IsoDate = string & { readonly [isoDateBrand]: true };
/** Mês de competência no formato "YYYY-MM". */
export type YearMonth = string & { readonly [yearMonthBrand]: true };

/** Faixa de anos aceita: evita as regras legadas do `Date` para anos < 100 e entradas absurdas. */
const MIN_YEAR = 1900;
const MAX_YEAR = 9999;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH = /^(\d{4})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function assertYearMonthParts(year: number, month: number): void {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`Ano fora da faixa suportada (${MIN_YEAR}–${MAX_YEAR}).`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError("Mês inválido: esperado de 1 a 12.");
  }
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** Quantidade de dias do mês (considera anos bissextos). `month` vai de 1 a 12. */
export function daysInMonth(year: number, month: number): number {
  assertYearMonthParts(year, month);
  if (month === 2 && isLeapYear(year)) return 29;
  return DAYS_IN_MONTH[month - 1] ?? 0;
}

/**
 * Dias desde 1970-01-01 (calendário gregoriano proléptico). Algoritmo "days from civil" de
 * Howard Hinnant: só operações inteiras. Validado no teste contra `Date.UTC` dia a dia.
 */
function toEpochDay(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const monthFromMarch = (month + 9) % 12;
  const dayOfYear = Math.floor((153 * monthFromMarch + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

/** Inverso de `toEpochDay` ("civil from days"). */
function fromEpochDay(epochDay: number): { year: number; month: number; day: number } {
  const z = epochDay + 719_468;
  const era = Math.floor(z / 146_097);
  const dayOfEra = z - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthFromMarch = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthFromMarch + 2) / 5) + 1;
  const month = monthFromMarch < 10 ? monthFromMarch + 3 : monthFromMarch - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

// ---------------------------------------------------------------------------------------------
// Construção e validação
// ---------------------------------------------------------------------------------------------

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== "string") return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

/** Valida e converte "YYYY-MM-DD". Rejeita datas inexistentes como "2026-02-30". */
export function toIsoDate(value: string): IsoDate {
  if (!isIsoDate(value)) {
    throw new RangeError("Data inválida: esperado um dia existente no formato AAAA-MM-DD.");
  }
  return value;
}

/** Monta uma data a partir de partes. Lança erro se o dia não existir no mês. */
export function isoDate(year: number, month: number, day: number): IsoDate {
  return toIsoDate(`${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`);
}

/**
 * Monta uma data limitando o dia ao último dia do mês: dia 31 em fevereiro de 2026 vira
 * 2026-02-28 (e 2028-02-29 em ano bissexto). Usado para dias de fechamento/vencimento.
 */
export function clampedIsoDate(year: number, month: number, day: number): IsoDate {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new RangeError("Dia inválido: esperado de 1 a 31.");
  }
  return isoDate(year, month, Math.min(day, daysInMonth(year, month)));
}

export function parseIsoDate(value: IsoDate): { year: number; month: number; day: number } {
  const match = ISO_DATE.exec(toIsoDate(value));
  // toIsoDate já garantiu o formato; o fallback existe só para o compilador.
  return { year: Number(match?.[1]), month: Number(match?.[2]), day: Number(match?.[3]) };
}

// ---------------------------------------------------------------------------------------------
// Instante → data de calendário no fuso de referência
// ---------------------------------------------------------------------------------------------

/** Data de calendário em America/Sao_Paulo correspondente a um instante. */
export function toAppDate(instant: Date): IsoDate {
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError("Instante inválido.");
  }
  return toIsoDate(format(instant, "yyyy-MM-dd", { in: tz(APP_TIME_ZONE) }));
}

/** "Hoje" no Brasil, independentemente do fuso do servidor ou do navegador. */
export function todayInAppTimeZone(now: Date = new Date()): IsoDate {
  return toAppDate(now);
}

// ---------------------------------------------------------------------------------------------
// Aritmética de calendário (inteira — sem fuso nem horário de verão)
// ---------------------------------------------------------------------------------------------

function epochDayOf(value: IsoDate): number {
  const { year, month, day } = parseIsoDate(value);
  return toEpochDay(year, month, day);
}

/**
 * Soma meses mantendo o dia quando possível e limitando ao fim do mês quando não:
 * 2026-01-31 + 1 mês = 2026-02-28. Aceita valores negativos.
 */
export function addMonths(value: IsoDate, months: number): IsoDate {
  if (!Number.isInteger(months)) throw new RangeError("Quantidade de meses deve ser inteira.");
  const { year, month, day } = parseIsoDate(value);
  const index = year * 12 + (month - 1) + months;
  return clampedIsoDate(Math.floor(index / 12), (index % 12) + 1, day);
}

export function addDays(value: IsoDate, days: number): IsoDate {
  if (!Number.isSafeInteger(days)) throw new RangeError("Quantidade de dias deve ser inteira.");
  const { year, month, day } = fromEpochDay(epochDayOf(value) + days);
  return isoDate(year, month, day);
}

/** Diferença em dias de calendário: `daysBetween("2026-12-31", "2027-01-01") === 1`. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return epochDayOf(to) - epochDayOf(from);
}

/** Comparação para ordenação: negativo, zero ou positivo. */
export function compareIsoDates(a: IsoDate, b: IsoDate): number {
  // O formato fixo "YYYY-MM-DD" (anos de 4 dígitos) torna a ordem do texto igual à cronológica.
  return a < b ? -1 : a > b ? 1 : 0;
}

// ---------------------------------------------------------------------------------------------
// Mês de competência
// ---------------------------------------------------------------------------------------------

export function isYearMonth(value: unknown): value is YearMonth {
  if (typeof value !== "string") return false;
  const match = YEAR_MONTH.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12;
}

export function toYearMonth(value: string): YearMonth {
  if (!isYearMonth(value)) {
    throw new RangeError("Mês de competência inválido: esperado AAAA-MM.");
  }
  return value;
}

export function yearMonth(year: number, month: number): YearMonth {
  assertYearMonthParts(year, month);
  return toYearMonth(`${year}-${pad2(month)}`);
}

export function parseYearMonth(value: YearMonth): { year: number; month: number } {
  const match = YEAR_MONTH.exec(toYearMonth(value));
  return { year: Number(match?.[1]), month: Number(match?.[2]) };
}

export function yearMonthOf(value: IsoDate): YearMonth {
  const { year, month } = parseIsoDate(value);
  return yearMonth(year, month);
}

/** Soma meses a um mês de competência, atravessando viradas de ano: 2026-12 + 1 = 2027-01. */
export function addMonthsToYearMonth(value: YearMonth, months: number): YearMonth {
  if (!Number.isInteger(months)) throw new RangeError("Quantidade de meses deve ser inteira.");
  const { year, month } = parseYearMonth(value);
  // Aritmética inteira em "meses desde o ano 0" — sem datas envolvidas.
  const index = year * 12 + (month - 1) + months;
  return yearMonth(Math.floor(index / 12), (index % 12) + 1);
}

export function firstDayOfMonth(value: YearMonth): IsoDate {
  const { year, month } = parseYearMonth(value);
  return isoDate(year, month, 1);
}

export function lastDayOfMonth(value: YearMonth): IsoDate {
  const { year, month } = parseYearMonth(value);
  return isoDate(year, month, daysInMonth(year, month));
}

// ---------------------------------------------------------------------------------------------
// Exibição (camada de UI)
// ---------------------------------------------------------------------------------------------

/**
 * Mês em pt-BR: "long" → "dezembro de 2026"; "short" → "dez."; "shortYear" → "dez. 2026".
 * `capitalize` põe a inicial maiúscula (início de título ou de rótulo).
 */
export function formatYearMonth(
  value: YearMonth,
  style: "long" | "short" | "shortYear" = "long",
  capitalize = false,
): string {
  const first = firstDayOfMonth(value);
  const text =
    style === "long"
      ? formatCalendarDate(first, { month: "long", year: "numeric" })
      : style === "short"
        ? formatCalendarDate(first, { month: "short" })
        : `${formatCalendarDate(first, { month: "short" })} ${parseYearMonth(value).year}`;
  return capitalize ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

const calendarFormatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Formata uma data de calendário em pt-BR, ex.: { day: "numeric", month: "long",
 * year: "numeric" } → "5 de dezembro de 2026". O fuso UTC é usado dos dois lados (construção e
 * formatação), então o dia exibido é sempre o dia armazenado, em qualquer fuso da máquina.
 */
export function formatCalendarDate(
  value: IsoDate,
  options: Omit<Intl.DateTimeFormatOptions, "timeZone"> = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
): string {
  const key = JSON.stringify(options);
  let formatter = calendarFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" });
    calendarFormatters.set(key, formatter);
  }
  const { year, month, day } = parseIsoDate(value);
  return formatter.format(new Date(Date.UTC(year, month - 1, day)));
}
