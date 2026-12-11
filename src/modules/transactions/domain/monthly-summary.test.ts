import { describe, expect, it } from "vitest";

import { toYearMonth } from "@/shared/lib/dates";
import { toCents } from "@/shared/lib/money";

import {
  type MonthlyCategoryTotal,
  expensesByCategory,
  monthlyResult,
  monthlySummary,
} from "./monthly-summary";

const NOV = toYearMonth("2026-11");
const OCT = toYearMonth("2026-10");

function row(
  month: typeof NOV,
  kind: "income" | "expense",
  categoryId: string,
  total: number,
  transactionCount = 1,
): MonthlyCategoryTotal {
  return { month, kind, categoryId, total: toCents(total), transactionCount };
}

const ROWS = [
  row(NOV, "income", "salario", 250000),
  row(NOV, "expense", "moradia", 100000),
  row(NOV, "expense", "alimentacao", 35000, 2),
  row(OCT, "expense", "alimentacao", 7777),
  row(OCT, "income", "salario", 240000),
];

describe("monthlyResult", () => {
  it("é receitas − despesas, e pode ser negativo", () => {
    expect(monthlyResult(toCents(250000), toCents(135000))).toBe(115000);
    expect(monthlyResult(toCents(1000), toCents(1500))).toBe(-500);
    expect(monthlyResult(toCents(0), toCents(0))).toBe(0);
  });
});

describe("monthlySummary", () => {
  it("R$ 2.500 de receitas − R$ 1.350 de despesas = R$ 1.150 de resultado", () => {
    expect(monthlySummary(ROWS, NOV)).toEqual({
      month: NOV,
      income: 250000,
      expense: 135000,
      result: 115000,
    });
  });

  it("ignora outros meses", () => {
    expect(monthlySummary(ROWS, OCT)).toEqual({
      month: OCT,
      income: 240000,
      expense: 7777,
      result: 232223,
    });
  });

  it("mês sem lançamentos tem tudo zero (nada é inventado)", () => {
    expect(monthlySummary(ROWS, toYearMonth("2026-12"))).toEqual({
      month: toYearMonth("2026-12"),
      income: 0,
      expense: 0,
      result: 0,
    });
  });
});

describe("expensesByCategory", () => {
  it("só despesas do mês, da maior para a menor", () => {
    expect(expensesByCategory(ROWS, NOV)).toEqual([
      { categoryId: "moradia", total: 100000, transactionCount: 1 },
      { categoryId: "alimentacao", total: 35000, transactionCount: 2 },
    ]);
  });

  it("junta linhas repetidas da mesma categoria e desempata pelo id", () => {
    const rows = [
      row(NOV, "expense", "b", 500),
      row(NOV, "expense", "a", 300),
      row(NOV, "expense", "a", 200, 3),
    ];
    expect(expensesByCategory(rows, NOV)).toEqual([
      { categoryId: "a", total: 500, transactionCount: 4 },
      { categoryId: "b", total: 500, transactionCount: 1 },
    ]);
  });
});
