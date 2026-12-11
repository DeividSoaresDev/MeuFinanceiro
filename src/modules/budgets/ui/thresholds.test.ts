import { describe, expect, it } from "vitest";

import { USAGE_WARNING_PERCENT, usageStatus } from "@/shared/ui/usage-meter";

import { BUDGET_WARNING_PERCENT, budgetLevel } from "../domain/budget-status";

// O medidor visual (shared/ui) e a regra do domínio precisam concordar sobre os avisos.
describe("limiares do limite de gastos", () => {
  it("o medidor e o domínio usam o mesmo aviso de 80%", () => {
    expect(USAGE_WARNING_PERCENT).toBe(BUDGET_WARNING_PERCENT);
  });

  it("classificam todo percentual igual", () => {
    for (let percent = 0; percent <= 150; percent++) {
      expect(usageStatus(percent)).toBe(budgetLevel(percent));
    }
  });
});
