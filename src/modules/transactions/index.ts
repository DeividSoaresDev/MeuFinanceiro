// API pública do módulo transactions (movimentações, totais do mês, histórico e comparações).
// Outros módulos e as rotas importam SOMENTE daqui.
export { expensesByCategory, monthlyResult, monthlySummary } from "./domain/monthly-summary";
export type {
  CategorySpending,
  MonthlyCategoryTotal,
  MonthlySummary,
  TransactionKind,
} from "./domain/monthly-summary";
export { change, compareMonths } from "./domain/comparison";
export type { Change, MonthComparison } from "./domain/comparison";
