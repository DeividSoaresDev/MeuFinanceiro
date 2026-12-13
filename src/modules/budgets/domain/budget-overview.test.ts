import { describe, expect, it } from "vitest";

import { toYearMonth } from "@/shared/lib/dates";
import { type Cents, toCents } from "@/shared/lib/money";

import { budgetLines, byAttention, summarizeBudgets } from "./budget-overview";
import type { BudgetEntry } from "./effective-limit";

const NOV = toYearMonth("2026-11");
const DEC = toYearMonth("2026-12");

function entry(categoryId: string, month: string, amount: number | null): BudgetEntry {
  return {
    categoryId,
    startsMonth: toYearMonth(month),
    amount: amount === null ? null : toCents(amount),
  };
}

const ENTRIES = [
  entry("lazer", "2026-09", 50000),
  entry("lazer", "2026-12", 80000),
  entry("moradia", "2026-10", 150000),
  entry("saude", "2026-11", 20000),
  entry("saude", "2026-12", null),
];

function spent(values: Record<string, number>): Map<string, Cents> {
  return new Map(Object.entries(values).map(([k, v]) => [k, toCents(v)]));
}

describe("budgetLines", () => {
  it("usa o limite que valia em cada mês: mudar em dezembro não altera novembro", () => {
    const nov = budgetLines(["lazer"], ENTRIES, spent({ lazer: 45000 }), NOV)[0];
    const dec = budgetLines(["lazer"], ENTRIES, spent({ lazer: 45000 }), DEC)[0];
    expect(nov?.limit).toBe(50000);
    expect(nov?.status?.level).toBe("warning"); // 90%
    expect(dec?.limit).toBe(80000);
    expect(dec?.status?.level).toBe("ok"); // 56%
  });

  it("calcula gasto, restante, percentual e nível; sem limite não tem status", () => {
    const lines = budgetLines(
      ["lazer", "moradia", "saude", "outros"],
      ENTRIES,
      spent({ lazer: 85000, moradia: 120000, saude: 9000 }),
      DEC,
    );
    expect(lines.map((l) => [l.categoryId, l.limit, l.spent, l.status?.level ?? null])).toEqual([
      ["lazer", 80000, 85000, "over"],
      ["moradia", 150000, 120000, "warning"],
      ["saude", null, 9000, null],
      ["outros", null, 0, null],
    ]);
    expect(lines[0]?.status).toMatchObject({ remaining: 0, exceededBy: 5000, percent: 106 });
    expect(lines[1]?.status).toMatchObject({ remaining: 30000, exceededBy: 0, percent: 80 });
  });

  it("o histórico mostra só as entradas até o mês consultado", () => {
    const [nov] = budgetLines(["lazer"], ENTRIES, spent({}), NOV);
    expect(nov?.history.map((e) => e.startsMonth)).toEqual(["2026-09"]);
    const [dec] = budgetLines(["lazer"], ENTRIES, spent({}), DEC);
    expect(dec?.history.map((e) => e.startsMonth)).toEqual(["2026-12", "2026-09"]);
  });
});

describe("summarizeBudgets e byAttention", () => {
  const lines = budgetLines(
    ["outros", "moradia", "lazer", "saude"],
    ENTRIES,
    spent({ lazer: 85000, moradia: 120000, outros: 7000 }),
    DEC,
  );

  it("resume quantos limites, alertas e totais (só categorias com limite)", () => {
    expect(summarizeBudgets(lines)).toEqual({
      limited: 2,
      warning: 1,
      over: 1,
      totalLimit: 230000,
      spentInLimited: 205000,
    });
  });

  it("ordena ultrapassados, perto do limite, com limite e sem limite", () => {
    expect([...lines].sort(byAttention).map((l) => l.categoryId)).toEqual([
      "lazer",
      "moradia",
      "outros",
      "saude",
    ]);
  });
});
