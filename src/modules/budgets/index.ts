// API pública do módulo budgets (limites mensais por categoria de despesa).
// Outros módulos e as rotas importam SOMENTE daqui.
export { budgetChangeMonth, effectiveLimit } from "./domain/effective-limit";
export type { BudgetEntry } from "./domain/effective-limit";
export { BUDGET_WARNING_PERCENT, budgetLevel, budgetStatus } from "./domain/budget-status";
export type { BudgetLevel, BudgetStatus } from "./domain/budget-status";
export { budgetHistory, planBudgetChange } from "./domain/budget-plan";
export type { BudgetWrite } from "./domain/budget-plan";
export { budgetLines, byAttention, summarizeBudgets } from "./domain/budget-overview";
export type { BudgetLine, BudgetSummary } from "./domain/budget-overview";

// Leituras (Server Components)
export { getBudgetOverview } from "./application/queries";
export type { BudgetOverview, BudgetOverviewLine } from "./application/queries";

// Telas
export { BudgetList } from "./ui/budget-list";
