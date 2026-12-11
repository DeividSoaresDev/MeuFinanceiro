import { describe, expect, it } from "vitest";

import { toYearMonth } from "@/shared/lib/dates";
import { toCents } from "@/shared/lib/money";

import { type BudgetEntry, budgetChangeMonth, effectiveLimit } from "./effective-limit";

const m = toYearMonth;

const ENTRIES: BudgetEntry[] = [
  // Ordem embaralhada de propósito: a resolução não depende da ordem.
  { categoryId: "lazer", startsMonth: m("2026-09"), amount: toCents(30000) },
  { categoryId: "lazer", startsMonth: m("2026-06"), amount: toCents(50000) },
  { categoryId: "lazer", startsMonth: m("2026-11"), amount: null },
  { categoryId: "lazer", startsMonth: m("2027-02"), amount: toCents(20000) },
  { categoryId: "saude", startsMonth: m("2026-01"), amount: toCents(10000) },
];

describe("effectiveLimit", () => {
  it.each([
    ["antes da primeira entrada", "2026-05", null],
    ["no mês da primeira entrada", "2026-06", 50000],
    ["recorrente nos meses seguintes", "2026-08", 50000],
    ["muda a partir da nova entrada", "2026-09", 30000],
    ["continua até a próxima mudança", "2026-10", 30000],
    ["amount nulo = sem limite a partir dali", "2026-12", null],
    ["entrada futura passa a valer no mês dela", "2027-02", 20000],
    ["e continua depois", "2030-01", 20000],
  ])("%s (%s)", (_case, month, expected) => {
    expect(effectiveLimit(ENTRIES, "lazer", m(month))).toBe(expected);
  });

  it("considera só a categoria pedida", () => {
    expect(effectiveLimit(ENTRIES, "saude", m("2026-09"))).toBe(10000);
    expect(effectiveLimit(ENTRIES, "moradia", m("2026-09"))).toBeNull();
  });

  it("uma mudança feita hoje não altera o limite de meses anteriores", () => {
    const before = effectiveLimit(ENTRIES, "lazer", m("2026-10"));
    const changed = [
      ...ENTRIES,
      { categoryId: "lazer", startsMonth: budgetChangeMonth(m("2026-12")), amount: toCents(1) },
    ];
    expect(effectiveLimit(changed, "lazer", m("2026-10"))).toBe(before);
    expect(effectiveLimit(changed, "lazer", m("2026-12"))).toBe(1);
  });
});

describe("budgetChangeMonth", () => {
  it("sem mês pedido, vale a partir do mês atual", () => {
    expect(budgetChangeMonth(m("2026-12"))).toBe("2026-12");
  });

  it("aceita o mês atual ou um futuro", () => {
    expect(budgetChangeMonth(m("2026-12"), m("2026-12"))).toBe("2026-12");
    expect(budgetChangeMonth(m("2026-12"), m("2027-01"))).toBe("2027-01");
  });

  it("recusa mês anterior", () => {
    expect(() => budgetChangeMonth(m("2026-12"), m("2026-11"))).toThrow(RangeError);
  });
});
