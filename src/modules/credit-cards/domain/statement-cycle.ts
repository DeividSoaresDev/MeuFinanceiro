/**
 * Ciclo de faturas de cartão de crédito (função pura, sem banco nem framework).
 *
 * Regras adotadas (documentadas em CLAUDE.md):
 * - A fatura FECHA no `closingDay` de cada mês. Se o mês não tem esse dia (ex.: 31 em
 *   fevereiro), fecha no último dia do mês.
 * - Compra feita ANTES da data de fechamento entra na fatura que fecha naquele mês; compra feita
 *   NO dia do fechamento ou depois entra na fatura seguinte.
 * - O vencimento é no `dueDay`: no mesmo mês do fechamento se `dueDay > closingDay`, senão no mês
 *   seguinte. Também é limitado ao último dia do mês.
 * - Se o limite ao fim do mês fizer o vencimento cair no dia do fechamento ou antes (só ocorre
 *   com fechamento ≥ 28 e vencimento no mesmo mês, ex.: fecha 28, vence 30, em fevereiro), o
 *   vencimento passa para o dia seguinte ao fechamento.
 * - A fatura é identificada pelo mês do VENCIMENTO (`referenceMonth`), como os bancos costumam
 *   nomear ("fatura de março" é a que vence em março). No ajuste acima, vale o mês nominal: a
 *   fatura de fevereiro que vence em 01/03 continua sendo "fevereiro".
 * - Na compra parcelada, a parcela N cai N-1 faturas depois da primeira.
 */
import {
  type IsoDate,
  type YearMonth,
  addDays,
  addMonthsToYearMonth,
  clampedIsoDate,
  compareIsoDates,
  parseYearMonth,
  yearMonthOf,
} from "@/shared/lib/dates";
import { type Cents, splitInstallments } from "@/shared/lib/money";

/** Teto técnico de parcelas por compra. Pode ser revisto como regra de produto. */
export const MAX_INSTALLMENTS = 99;

export type BillingDays = {
  /** Dia de fechamento da fatura (1–31). */
  closingDay: number;
  /** Dia de vencimento da fatura (1–31). */
  dueDay: number;
};

export type StatementPeriod = {
  /** Mês do vencimento, que identifica a fatura (AAAA-MM). */
  referenceMonth: YearMonth;
  closingDate: IsoDate;
  dueDate: IsoDate;
};

export type PlannedInstallment = StatementPeriod & {
  /** Número da parcela, de 1 a `count`. */
  number: number;
  count: number;
  amount: Cents;
};

function assertDay(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 1 || value > 31) {
    throw new RangeError(`${label} deve ser um inteiro de 1 a 31.`);
  }
}

export function assertBillingDays({ closingDay, dueDay }: BillingDays): void {
  assertDay(closingDay, "O dia de fechamento");
  assertDay(dueDay, "O dia de vencimento");
  if (closingDay === dueDay) {
    throw new RangeError("O dia de vencimento deve ser diferente do dia de fechamento.");
  }
}

function closingDateIn(month: YearMonth, closingDay: number): IsoDate {
  const { year, month: m } = parseYearMonth(month);
  return clampedIsoDate(year, m, closingDay);
}

/** Fatura que fecha no mês `closingMonth`. */
export function statementClosingIn(closingMonth: YearMonth, days: BillingDays): StatementPeriod {
  assertBillingDays(days);
  const closingDate = closingDateIn(closingMonth, days.closingDay);

  const dueMonth =
    days.dueDay > days.closingDay ? closingMonth : addMonthsToYearMonth(closingMonth, 1);
  const { year, month } = parseYearMonth(dueMonth);
  let dueDate = clampedIsoDate(year, month, days.dueDay);
  if (compareIsoDates(dueDate, closingDate) <= 0) {
    dueDate = addDays(closingDate, 1);
  }

  // A referência é o mês NOMINAL do vencimento, mesmo que a data tenha sido empurrada para o mês
  // seguinte acima; usar o mês da data ajustada faria duas faturas seguidas terem a mesma
  // referência.
  return { referenceMonth: dueMonth, closingDate, dueDate };
}

/** Mês em que fecha a fatura que recebe uma compra feita em `purchaseDate`. */
function closingMonthFor(purchaseDate: IsoDate, days: BillingDays): YearMonth {
  const purchaseMonth = yearMonthOf(purchaseDate);
  const closingThisMonth = closingDateIn(purchaseMonth, days.closingDay);
  return compareIsoDates(purchaseDate, closingThisMonth) < 0
    ? purchaseMonth
    : addMonthsToYearMonth(purchaseMonth, 1);
}

/** Fatura em que entra uma compra à vista (ou a 1ª parcela de uma compra parcelada). */
export function statementForPurchase(purchaseDate: IsoDate, days: BillingDays): StatementPeriod {
  assertBillingDays(days);
  return statementClosingIn(closingMonthFor(purchaseDate, days), days);
}

/**
 * Planeja as parcelas de uma compra: valor de cada uma (soma exata = total) e a fatura em que
 * cada uma entra. A data da compra é preservada pelo chamador; aqui só se calcula a competência.
 */
export function planInstallments(input: {
  total: Cents;
  count: number;
  purchaseDate: IsoDate;
  billingDays: BillingDays;
}): PlannedInstallment[] {
  const { total, count, purchaseDate, billingDays } = input;
  assertBillingDays(billingDays);
  if (!Number.isInteger(count) || count < 1 || count > MAX_INSTALLMENTS) {
    throw new RangeError(`A quantidade de parcelas deve ser de 1 a ${MAX_INSTALLMENTS}.`);
  }

  const amounts = splitInstallments(total, count);
  const firstClosingMonth = closingMonthFor(purchaseDate, billingDays);

  return amounts.map((amount, index) => ({
    number: index + 1,
    count,
    amount,
    ...statementClosingIn(addMonthsToYearMonth(firstClosingMonth, index), billingDays),
  }));
}
