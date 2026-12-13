import { describe, expect, it } from "vitest";

import { toIsoDate, toYearMonth, type YearMonth } from "@/shared/lib/dates";
import { toCents } from "@/shared/lib/money";

import type { MonthlyCategoryTotal } from "./monthly-summary";
import {
  comparisonWindow,
  monthFromParam,
  monthlySeries,
  recentMonths,
  totalsByCategory,
} from "./periods";

const m = toYearMonth;
const d = toIsoDate;

function row(
  month: YearMonth,
  kind: "income" | "expense",
  categoryId: string,
  total: number,
  transactionCount = 1,
): MonthlyCategoryTotal {
  return { month, kind, categoryId, total: toCents(total), transactionCount };
}

describe("monthFromParam", () => {
  const fallback = m("2026-12");

  it("aceita AAAA-MM válido", () => {
    expect(monthFromParam("2026-03", fallback)).toBe("2026-03");
    expect(monthFromParam(["2025-01", "2024-01"], fallback)).toBe("2025-01");
  });

  it("ausente, inválido ou fora de 2000–2099 cai no padrão", () => {
    for (const value of [undefined, "", "2026-13", "2026-1", "1999-12", "2100-01", "abc", 202612]) {
      expect(monthFromParam(value, fallback)).toBe("2026-12");
    }
  });
});

describe("recentMonths", () => {
  it("lista os meses que terminam no mês pedido, do mais antigo ao mais recente", () => {
    expect(recentMonths(m("2026-02"), 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });

  it("um mês só", () => {
    expect(recentMonths(m("2026-12"), 1)).toEqual(["2026-12"]);
  });

  it("recusa quantidade inválida", () => {
    expect(() => recentMonths(m("2026-12"), 0)).toThrow(RangeError);
    expect(() => recentMonths(m("2026-12"), 1.5)).toThrow(RangeError);
  });
});

describe("comparisonWindow", () => {
  it("mês atual: do dia 1 até hoje contra o mesmo trecho do mês anterior", () => {
    expect(comparisonWindow(m("2026-12"), d("2026-12-12"))).toEqual({
      current: { from: "2026-12-01", to: "2026-12-12" },
      previous: { from: "2026-11-01", to: "2026-11-12" },
      partial: true,
      untilDay: 12,
    });
  });

  it("mês atual no dia 31: o mês anterior mais curto é limitado ao último dia dele", () => {
    expect(comparisonWindow(m("2026-03"), d("2026-03-31")).previous).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
    expect(comparisonWindow(m("2028-03"), d("2028-03-30")).previous.to).toBe("2028-02-29");
  });

  it("janeiro compara com dezembro do ano anterior", () => {
    expect(comparisonWindow(m("2027-01"), d("2027-01-05")).previous).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
    });
  });

  it("mês passado: meses inteiros", () => {
    expect(comparisonWindow(m("2026-11"), d("2026-12-12"))).toEqual({
      current: { from: "2026-11-01", to: "2026-11-30" },
      previous: { from: "2026-10-01", to: "2026-10-31" },
      partial: false,
      untilDay: 30,
    });
  });
});

describe("monthlySeries", () => {
  it("um resumo por mês pedido; mês sem lançamento fica zerado", () => {
    const rows = [
      row(m("2026-10"), "income", "salario", 300000),
      row(m("2026-10"), "expense", "moradia", 120000),
      row(m("2026-12"), "expense", "lazer", 5000),
    ];
    expect(monthlySeries(rows, [m("2026-10"), m("2026-11"), m("2026-12")])).toEqual([
      { month: "2026-10", income: 300000, expense: 120000, result: 180000 },
      { month: "2026-11", income: 0, expense: 0, result: 0 },
      { month: "2026-12", income: 0, expense: 5000, result: -5000 },
    ]);
  });
});

describe("totalsByCategory", () => {
  it("soma os meses recebidos por categoria, do maior para o menor, com a fatia de cada uma", () => {
    const rows = [
      row(m("2026-11"), "expense", "moradia", 100000),
      row(m("2026-12"), "expense", "moradia", 100000),
      row(m("2026-12"), "expense", "alimentacao", 50000, 3),
      row(m("2026-12"), "expense", "lazer", 50000, 2),
      row(m("2026-12"), "income", "salario", 999999),
    ];
    expect(totalsByCategory(rows, "expense")).toEqual([
      { categoryId: "moradia", total: 200000, transactionCount: 2, share: 66 },
      { categoryId: "alimentacao", total: 50000, transactionCount: 3, share: 16 },
      { categoryId: "lazer", total: 50000, transactionCount: 2, share: 16 },
    ]);
  });

  it("sem linhas do tipo: lista vazia", () => {
    expect(totalsByCategory([row(m("2026-12"), "income", "salario", 1)], "expense")).toEqual([]);
  });
});
