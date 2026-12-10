import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonthsToYearMonth,
  compareIsoDates,
  daysBetween,
  toIsoDate,
  toYearMonth,
} from "@/shared/lib/dates";
import { type Cents, sum, toCents } from "@/shared/lib/money";

import {
  type BillingDays,
  MAX_INSTALLMENTS,
  planInstallments,
  statementClosingIn,
  statementForPurchase,
} from "./statement-cycle";

const d = toIsoDate;
const c = toCents;

describe("statementForPurchase — em qual fatura entra a compra", () => {
  const days: BillingDays = { closingDay: 10, dueDay: 20 };

  it("compra antes do fechamento entra na fatura do mês", () => {
    expect(statementForPurchase(d("2026-03-09"), days)).toEqual({
      referenceMonth: "2026-03",
      closingDate: "2026-03-10",
      dueDate: "2026-03-20",
    });
  });

  it("compra NO dia do fechamento vai para a fatura seguinte", () => {
    expect(statementForPurchase(d("2026-03-10"), days)).toEqual({
      referenceMonth: "2026-04",
      closingDate: "2026-04-10",
      dueDate: "2026-04-20",
    });
  });

  it("compra depois do fechamento vai para a fatura seguinte", () => {
    expect(statementForPurchase(d("2026-03-11"), days).referenceMonth).toBe("2026-04");
  });

  it("vencimento antes do dia de fechamento cai no mês seguinte, atravessando o ano", () => {
    const crossYear: BillingDays = { closingDay: 25, dueDay: 5 };
    expect(statementForPurchase(d("2026-12-24"), crossYear)).toEqual({
      referenceMonth: "2027-01",
      closingDate: "2026-12-25",
      dueDate: "2027-01-05",
    });
    expect(statementForPurchase(d("2026-12-25"), crossYear)).toEqual({
      referenceMonth: "2027-02",
      closingDate: "2027-01-25",
      dueDate: "2027-02-05",
    });
  });

  it("compra em 31/12 com fechamento no dia 1 entra na fatura que fecha em 01/01", () => {
    const days1: BillingDays = { closingDay: 1, dueDay: 8 };
    expect(statementForPurchase(d("2026-12-31"), days1)).toEqual({
      referenceMonth: "2027-01",
      closingDate: "2027-01-01",
      dueDate: "2027-01-08",
    });
    expect(statementForPurchase(d("2027-01-01"), days1).closingDate).toBe("2027-02-01");
  });

  describe("fechamento no dia 31 (meses mais curtos)", () => {
    const days31: BillingDays = { closingDay: 31, dueDay: 10 };

    it("em fevereiro comum, fecha em 28/02", () => {
      expect(statementForPurchase(d("2026-02-27"), days31)).toEqual({
        referenceMonth: "2026-03",
        closingDate: "2026-02-28",
        dueDate: "2026-03-10",
      });
    });

    it("compra em 28/02 (= dia efetivo do fechamento) vai para a fatura de março", () => {
      expect(statementForPurchase(d("2026-02-28"), days31).closingDate).toBe("2026-03-31");
    });

    it("em ano bissexto, fecha em 29/02", () => {
      expect(statementForPurchase(d("2028-02-28"), days31).closingDate).toBe("2028-02-29");
      expect(statementForPurchase(d("2028-02-29"), days31).closingDate).toBe("2028-03-31");
    });

    it("compra em 31/01 (dia do fechamento) vai para a fatura que fecha no fim de fevereiro", () => {
      expect(statementForPurchase(d("2026-01-31"), days31).closingDate).toBe("2026-02-28");
    });

    it("em abril, fecha em 30/04", () => {
      expect(statementForPurchase(d("2026-04-15"), days31).closingDate).toBe("2026-04-30");
    });
  });
});

describe("statementClosingIn — vencimento limitado ao fim do mês", () => {
  it("se o limite fizer o vencimento coincidir com o fechamento, vence no dia seguinte", () => {
    // Fecha 28, vence 30: em fevereiro/2026 os dois cairiam em 28/02.
    expect(statementClosingIn(toYearMonth("2026-02"), { closingDay: 28, dueDay: 30 })).toEqual({
      referenceMonth: "2026-02",
      closingDate: "2026-02-28",
      dueDate: "2026-03-01",
    });
  });

  it("no bissexto não há colisão", () => {
    expect(statementClosingIn(toYearMonth("2028-02"), { closingDay: 28, dueDay: 30 })).toEqual({
      referenceMonth: "2028-02",
      closingDate: "2028-02-28",
      dueDate: "2028-02-29",
    });
  });

  it("vencimento 31 em mês de 30 dias vence no dia 30", () => {
    expect(statementClosingIn(toYearMonth("2026-04"), { closingDay: 20, dueDay: 31 })).toEqual({
      referenceMonth: "2026-04",
      closingDate: "2026-04-20",
      dueDate: "2026-04-30",
    });
  });

  it.each([
    [{ closingDay: 0, dueDay: 10 }],
    [{ closingDay: 32, dueDay: 10 }],
    [{ closingDay: 10, dueDay: 0 }],
    [{ closingDay: 10, dueDay: 10 }],
    [{ closingDay: 10.5, dueDay: 20 }],
  ])("rejeita configuração inválida %j", (days) => {
    expect(() => statementClosingIn(toYearMonth("2026-01"), days)).toThrow(RangeError);
    expect(() => statementForPurchase(d("2026-01-15"), days)).toThrow(RangeError);
  });
});

describe("varredura de invariantes — todas as combinações de fechamento × vencimento", () => {
  // Compras de 15/12/2027 a 15/03/2028: cobre virada de ano e fevereiro bissexto.
  const purchases = Array.from({ length: 92 }, (_, i) => addDays(d("2027-12-15"), i));
  const configs: BillingDays[] = [];
  for (let closingDay = 1; closingDay <= 31; closingDay++) {
    for (let dueDay = 1; dueDay <= 31; dueDay++) {
      if (closingDay !== dueDay) configs.push({ closingDay, dueDay });
    }
  }

  it("a compra vem antes do fechamento, que vem antes do vencimento, com intervalos de no máximo 31 dias", () => {
    let checked = 0;
    for (const days of configs) {
      for (const purchase of purchases) {
        const s = statementForPurchase(purchase, days);
        const toClosing = daysBetween(purchase, s.closingDate);
        const toDue = daysBetween(s.closingDate, s.dueDate);
        if (toClosing < 1 || toClosing > 31) {
          throw new Error(`fechamento fora do intervalo: ${purchase} ${JSON.stringify(days)}`);
        }
        if (toDue < 1 || toDue > 31) {
          throw new Error(`vencimento fora do intervalo: ${purchase} ${JSON.stringify(days)}`);
        }
        checked++;
      }
    }
    expect(checked).toBe(configs.length * purchases.length);
  });

  it("faturas consecutivas têm meses de referência consecutivos e datas sempre crescentes", () => {
    for (const days of configs) {
      let previous = statementClosingIn(toYearMonth("2027-10"), days);
      for (let i = 1; i <= 18; i++) {
        const current = statementClosingIn(addMonthsToYearMonth(toYearMonth("2027-10"), i), days);
        const label = `${current.closingDate} ${JSON.stringify(days)}`;
        if (current.referenceMonth !== addMonthsToYearMonth(previous.referenceMonth, 1)) {
          throw new Error(`referência não consecutiva: ${label}`);
        }
        if (compareIsoDates(current.closingDate, previous.closingDate) <= 0) {
          throw new Error(`fechamento não crescente: ${label}`);
        }
        if (compareIsoDates(current.dueDate, previous.dueDate) <= 0) {
          throw new Error(`vencimento não crescente: ${label}`);
        }
        previous = current;
      }
    }
  });
});

describe("planInstallments — compra parcelada", () => {
  it("R$ 1.000,00 em 3x atravessando a virada do ano", () => {
    const plan = planInstallments({
      total: c(100_000),
      count: 3,
      purchaseDate: d("2026-11-20"),
      billingDays: { closingDay: 5, dueDay: 12 },
    });
    expect(plan).toEqual([
      {
        number: 1,
        count: 3,
        amount: 33_334,
        referenceMonth: "2026-12",
        closingDate: "2026-12-05",
        dueDate: "2026-12-12",
      },
      {
        number: 2,
        count: 3,
        amount: 33_333,
        referenceMonth: "2027-01",
        closingDate: "2027-01-05",
        dueDate: "2027-01-12",
      },
      {
        number: 3,
        count: 3,
        amount: 33_333,
        referenceMonth: "2027-02",
        closingDate: "2027-02-05",
        dueDate: "2027-02-12",
      },
    ]);
  });

  it("12x com fechamento no dia 31 acompanha o último dia de cada mês, incluindo fevereiro bissexto", () => {
    const plan = planInstallments({
      total: c(129_990),
      count: 12,
      purchaseDate: d("2027-12-31"),
      billingDays: { closingDay: 31, dueDay: 7 },
    });
    expect(plan.map((p) => p.closingDate)).toEqual([
      "2028-01-31",
      "2028-02-29",
      "2028-03-31",
      "2028-04-30",
      "2028-05-31",
      "2028-06-30",
      "2028-07-31",
      "2028-08-31",
      "2028-09-30",
      "2028-10-31",
      "2028-11-30",
      "2028-12-31",
    ]);
    expect(plan.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(sum(plan.map((p) => p.amount))).toBe(129_990);
  });

  it("à vista (1x) é a própria fatura da compra", () => {
    const days: BillingDays = { closingDay: 10, dueDay: 20 };
    const [only] = planInstallments({
      total: c(4590),
      count: 1,
      purchaseDate: d("2026-03-10"),
      billingDays: days,
    });
    expect(only).toEqual({
      number: 1,
      count: 1,
      amount: 4590,
      ...statementForPurchase(d("2026-03-10"), days),
    });
  });

  it("varredura: a soma das parcelas é sempre o total e cada parcela cai em uma fatura distinta e consecutiva", () => {
    const totals = [1, 99, 100, 10_000, 99_999, 1_234_567, 999_999_99] as Cents[];
    const counts = [1, 2, 3, 7, 10, 12, 24, 48, MAX_INSTALLMENTS];
    const daysList: BillingDays[] = [
      { closingDay: 1, dueDay: 10 },
      { closingDay: 25, dueDay: 5 },
      { closingDay: 31, dueDay: 7 },
      { closingDay: 28, dueDay: 30 },
    ];
    for (const total of totals) {
      for (const count of counts) {
        if (count > total) continue;
        for (const billingDays of daysList) {
          const plan = planInstallments({
            total,
            count,
            purchaseDate: d("2026-12-31"),
            billingDays,
          });
          expect(plan).toHaveLength(count);
          expect(sum(plan.map((p) => p.amount))).toBe(total);
          for (let i = 1; i < plan.length; i++) {
            const prev = plan[i - 1];
            const curr = plan[i];
            expect(curr?.referenceMonth).toBe(prev && addMonthsToYearMonth(prev.referenceMonth, 1));
          }
        }
      }
    }
  });

  it.each([
    ["zero parcelas", 0],
    ["parcelas negativas", -1],
    ["parcelas fracionárias", 2.5],
    ["acima do teto", MAX_INSTALLMENTS + 1],
  ])("rejeita %s", (_label, count) => {
    expect(() =>
      planInstallments({
        total: c(10_000),
        count,
        purchaseDate: d("2026-01-01"),
        billingDays: { closingDay: 10, dueDay: 20 },
      }),
    ).toThrow(RangeError);
  });

  it("rejeita total zero ou negativo", () => {
    for (const total of [0, -100]) {
      expect(() =>
        planInstallments({
          total: c(total),
          count: 2,
          purchaseDate: d("2026-01-01"),
          billingDays: { closingDay: 10, dueDay: 20 },
        }),
      ).toThrow(RangeError);
    }
  });
});
