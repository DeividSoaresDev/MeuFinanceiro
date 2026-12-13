import { describe, expect, it } from "vitest";

import { toYearMonth } from "@/shared/lib/dates";
import { toCents } from "@/shared/lib/money";

import { budgetHistory, planBudgetChange } from "./budget-plan";
import type { BudgetEntry } from "./effective-limit";

const DEC = toYearMonth("2026-12");
const NOV = toYearMonth("2026-11");
const SEP = toYearMonth("2026-09");

function entry(month: string, amount: number | null, categoryId = "lazer"): BudgetEntry {
  return {
    categoryId,
    startsMonth: toYearMonth(month),
    amount: amount === null ? null : toCents(amount),
  };
}

describe("planBudgetChange", () => {
  it("primeiro limite da categoria: cria a entrada do mês atual", () => {
    expect(planBudgetChange([], "lazer", DEC, toCents(50000))).toEqual({
      type: "insert",
      startsMonth: DEC,
      amount: 50000,
    });
  });

  it("mudar um limite herdado de um mês anterior cria a entrada do mês atual (o passado fica)", () => {
    const entries = [entry("2026-09", 50000)];
    expect(planBudgetChange(entries, "lazer", DEC, toCents(80000))).toEqual({
      type: "insert",
      startsMonth: DEC,
      amount: 80000,
    });
  });

  it("mudar de novo no mesmo mês ajusta a entrada do mês atual", () => {
    const entries = [entry("2026-09", 50000), entry("2026-12", 80000)];
    expect(planBudgetChange(entries, "lazer", DEC, toCents(90000))).toEqual({
      type: "update",
      startsMonth: DEC,
      amount: 90000,
    });
  });

  it("voltar ao valor herdado apaga a entrada do mês atual, que ficou desnecessária", () => {
    const entries = [entry("2026-09", 50000), entry("2026-12", 80000)];
    expect(planBudgetChange(entries, "lazer", DEC, toCents(50000))).toEqual({
      type: "delete",
      startsMonth: DEC,
    });
  });

  it("mesmo valor que já vale: nada a gravar", () => {
    expect(planBudgetChange([entry("2026-09", 50000)], "lazer", DEC, toCents(50000))).toEqual({
      type: "none",
    });
    expect(planBudgetChange([entry("2026-12", 50000)], "lazer", DEC, toCents(50000))).toEqual({
      type: "none",
    });
  });

  it("remover um limite herdado grava 'sem limite' a partir do mês atual", () => {
    expect(planBudgetChange([entry("2026-09", 50000)], "lazer", DEC, null)).toEqual({
      type: "insert",
      startsMonth: DEC,
      amount: null,
    });
  });

  it("remover um limite criado neste mês, sem nada antes: apaga a entrada", () => {
    expect(planBudgetChange([entry("2026-12", 50000)], "lazer", DEC, null)).toEqual({
      type: "delete",
      startsMonth: DEC,
    });
  });

  it("remover quando não há limite: nada a gravar", () => {
    expect(planBudgetChange([], "lazer", DEC, null)).toEqual({ type: "none" });
    expect(planBudgetChange([entry("2026-09", null)], "lazer", DEC, null)).toEqual({
      type: "none",
    });
  });

  it("entradas de outras categorias não interferem", () => {
    const entries = [entry("2026-12", 50000, "moradia")];
    expect(planBudgetChange(entries, "lazer", DEC, toCents(50000)).type).toBe("insert");
  });

  it("nunca planeja gravar num mês anterior ao atual", () => {
    const entries = [entry("2026-09", 50000), entry("2026-11", 70000)];
    for (const amount of [toCents(1), toCents(70000), null]) {
      const write = planBudgetChange(entries, "lazer", DEC, amount);
      if (write.type !== "none") expect(write.startsMonth).toBe(DEC);
    }
  });
});

describe("budgetHistory", () => {
  it("entradas da categoria, da mais recente para a mais antiga", () => {
    const entries = [
      entry("2026-09", 50000),
      entry("2026-12", null),
      entry("2026-11", 70000),
      entry("2026-10", 1, "outra"),
    ];
    expect(budgetHistory(entries, "lazer").map((e) => e.startsMonth)).toEqual([DEC, NOV, SEP]);
  });
});
