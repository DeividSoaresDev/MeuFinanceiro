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
export {
  comparisonWindow,
  monthFromParam,
  monthlySeries,
  recentMonths,
  totalsByCategory,
} from "./domain/periods";
export type { CategoryTotal, ComparisonWindow, DateRange } from "./domain/periods";
export { monthTransactionsHref, transactionsHref } from "./domain/filters";
export { TRANSACTION_KIND_LABEL } from "./domain/transaction";
export type { Transaction } from "./domain/transaction";

// Leituras (Server Components)
export {
  getMonthComparison,
  getMonthlyTotals,
  getRecentTransactions,
  getTransactionById,
  getTransactionList,
} from "./application/queries";
export type {
  MonthComparisonData,
  TransactionList as TransactionListData,
} from "./application/queries";

// Telas
export { DeleteTransactionButton } from "./ui/delete-transaction-button";
export { RecentTransactions } from "./ui/recent-transactions";
export { TransactionForm } from "./ui/transaction-form-view";
export type { TransactionFormInitial } from "./ui/transaction-form";
export { TransactionList } from "./ui/transaction-list";
export { VoiceEntryButton } from "./ui/voice-entry-button";

// Lançamento por voz (interpretação pura e Server Action)
export { parseSpokenEntry } from "./domain/parse-spoken-entry";
export type { SpokenCategory, SpokenEntry } from "./domain/parse-spoken-entry";
export { interpretSpokenEntry } from "./application/voice-actions";
