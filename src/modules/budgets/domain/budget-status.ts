// Situação do limite de uma categoria no mês: limite, gasto, restante, percentual e nível.
import { type Cents, ZERO_CENTS, percentOf, subtract } from "@/shared/lib/money";

/** A partir deste percentual, o limite está "perto" (mesmo valor de USAGE_WARNING_PERCENT). */
export const BUDGET_WARNING_PERCENT = 80;

export type BudgetLevel = "ok" | "warning" | "over";

export type BudgetStatus = {
  limit: Cents;
  spent: Cents;
  /** Limite restante do orçamento (zero quando ultrapassado). */
  remaining: Cents;
  /** Quanto passou do limite (zero quando dentro dele). */
  exceededBy: Cents;
  /** Percentual inteiro do limite já gasto (arredondado para baixo; pode passar de 100). */
  percent: number;
  level: BudgetLevel;
};

export function budgetLevel(percent: number): BudgetLevel {
  if (percent >= 100) return "over";
  if (percent >= BUDGET_WARNING_PERCENT) return "warning";
  return "ok";
}

export function budgetStatus(limit: Cents, spent: Cents): BudgetStatus {
  if (limit <= 0) throw new RangeError("O limite deve ser positivo.");
  if (spent < 0) throw new RangeError("O gasto não pode ser negativo.");
  const difference = subtract(limit, spent);
  const percent = percentOf(spent, limit);
  return {
    limit,
    spent,
    remaining: difference > 0 ? difference : ZERO_CENTS,
    exceededBy: difference < 0 ? subtract(spent, limit) : ZERO_CENTS,
    percent,
    level: budgetLevel(percent),
  };
}
