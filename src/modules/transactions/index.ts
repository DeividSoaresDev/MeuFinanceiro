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
export { TRANSACTION_KIND_LABEL } from "./domain/transaction";
export type { Transaction } from "./domain/transaction";

// Leituras (Server Components)
export { getTransactionById, getTransactionList } from "./application/queries";
export type { TransactionList as TransactionListData } from "./application/queries";

// Telas
export { DeleteTransactionButton } from "./ui/delete-transaction-button";
export { TransactionForm } from "./ui/transaction-form-view";
export type { TransactionFormInitial } from "./ui/transaction-form";
export { TransactionList } from "./ui/transaction-list";
