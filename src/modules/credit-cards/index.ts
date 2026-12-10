// API pública do módulo credit-cards. Outros módulos e as rotas em src/app importam SOMENTE
// daqui (`@/modules/credit-cards`); arquivos internos são privados do módulo.
export {
  MAX_INSTALLMENTS,
  assertBillingDays,
  planInstallments,
  statementClosingIn,
  statementForPurchase,
} from "./domain/statement-cycle";
export type { BillingDays, PlannedInstallment, StatementPeriod } from "./domain/statement-cycle";
