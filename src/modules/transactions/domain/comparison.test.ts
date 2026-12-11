import { describe, expect, it } from "vitest";

import { toYearMonth } from "@/shared/lib/dates";
import { toCents } from "@/shared/lib/money";

import { change, compareMonths } from "./comparison";

const c = toCents;

describe("change", () => {
  it.each([
    ["alta", 12000, 10000, 2000, 20],
    ["queda", 7500, 10000, -2500, -25],
    ["igual", 10000, 10000, 0, 0],
    ["arredonda para baixo", 10001, 30000, -19999, -67],
    ["sem base (anterior zero)", 5000, 0, 5000, null],
    ["sem base (anterior negativo)", 5000, -1000, 6000, null],
  ])("%s", (_case, current, previous, difference, percent) => {
    expect(change(c(current), c(previous))).toEqual({
      current,
      previous,
      difference,
      percent,
    });
  });
});

describe("compareMonths", () => {
  it("compara receitas, despesas e resultado com o mês anterior", () => {
    const current = {
      month: toYearMonth("2026-11"),
      income: c(250000),
      expense: c(135000),
      result: c(115000),
    };
    const previous = {
      month: toYearMonth("2026-10"),
      income: c(250000),
      expense: c(150000),
      result: c(100000),
    };
    expect(compareMonths(current, previous)).toEqual({
      income: { current: 250000, previous: 250000, difference: 0, percent: 0 },
      expense: { current: 135000, previous: 150000, difference: -15000, percent: -10 },
      result: { current: 115000, previous: 100000, difference: 15000, percent: 15 },
    });
  });
});
