// API pública do módulo budgets (limites mensais por categoria de despesa).
// Outros módulos e as rotas importam SOMENTE daqui.
export { budgetChangeMonth, effectiveLimit } from "./domain/effective-limit";
export type { BudgetEntry } from "./domain/effective-limit";
export { BUDGET_WARNING_PERCENT, budgetLevel, budgetStatus } from "./domain/budget-status";
export type { BudgetLevel, BudgetStatus } from "./domain/budget-status";
