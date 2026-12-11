import { describe, expect, it } from "vitest";

import { toCents } from "@/shared/lib/money";

import { budgetLevel, budgetStatus } from "./budget-status";

const c = toCents;

describe("budgetStatus", () => {
  it.each([
    ["sem gasto", 50000, 0, 50000, 0, 0, "ok"],
    ["dentro do limite", 50000, 39999, 10001, 0, 79, "ok"],
    ["perto do limite (80%)", 50000, 40000, 10000, 0, 80, "warning"],
    ["no limite exato (100%)", 50000, 50000, 0, 0, 100, "over"],
    ["ultrapassado", 50000, 62500, 0, 12500, 125, "over"],
  ])("%s", (_case, limit, spent, remaining, exceededBy, percent, level) => {
    expect(budgetStatus(c(limit), c(spent))).toEqual({
      limit,
      spent,
      remaining,
      exceededBy,
      percent,
      level,
    });
  });

  it("recusa limite zero ou negativo e gasto negativo", () => {
    expect(() => budgetStatus(c(0), c(10))).toThrow(RangeError);
    expect(() => budgetStatus(c(-1), c(10))).toThrow(RangeError);
    expect(() => budgetStatus(c(100), c(-1))).toThrow(RangeError);
  });
});

describe("budgetLevel", () => {
  it.each([
    [0, "ok"],
    [79, "ok"],
    [80, "warning"],
    [99, "warning"],
    [100, "over"],
    [250, "over"],
  ])("%i%% → %s", (percent, level) => {
    expect(budgetLevel(percent)).toBe(level);
  });
});
