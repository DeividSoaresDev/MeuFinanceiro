/**
 * DADOS FICTÍCIOS — exclusivamente para a página de demonstração da identidade visual.
 *
 * Nenhum valor, nome ou instituição aqui é real. Instituições são genéricas ("Banco Exemplo",
 * "Cartão Exemplo"). Totais, gastos por categoria, uso de orçamento e parcelas são CALCULADOS a
 * partir destas movimentações com as funções reais do projeto (money, dates, credit-cards), para
 * que a página se comporte como a interface real, sem números avulsos.
 */
import { type BillingDays, planInstallments } from "@/modules/credit-cards";
import { type IsoDate, compareIsoDates, daysBetween, toIsoDate } from "@/shared/lib/dates";
import { type Cents, subtract, sum, toCents } from "@/shared/lib/money";

const c = toCents;
const d = toIsoDate;

/** "Hoje" na demonstração. */
export const DEMO_TODAY: IsoDate = d("2026-12-09");

export type DemoAccountId = "checking" | "savings" | "wallet" | "card";

export const DEMO_ACCOUNTS: readonly {
  id: DemoAccountId;
  name: string;
  institution: string;
  balance?: Cents;
}[] = [
  { id: "checking", name: "Conta corrente", institution: "Banco Exemplo", balance: c(821_490) },
  { id: "savings", name: "Poupança", institution: "Banco Exemplo", balance: c(1_540_000) },
  { id: "wallet", name: "Carteira", institution: "Dinheiro", balance: c(18_650) },
  { id: "card", name: "Cartão Exemplo", institution: "Cartão de crédito" },
];

export function accountName(id: DemoAccountId): string {
  return DEMO_ACCOUNTS.find((a) => a.id === id)?.name ?? "";
}

export const DEMO_TOTAL_BALANCE: Cents = sum(
  DEMO_ACCOUNTS.flatMap((a) => (a.balance === undefined ? [] : [a.balance])),
);

export type DemoCategoryId =
  "food" | "housing" | "transport" | "health" | "leisure" | "salary" | "extra" | "transfer";

export const DEMO_CATEGORIES: Readonly<Record<DemoCategoryId, string>> = {
  food: "Alimentação",
  housing: "Moradia",
  transport: "Transporte",
  health: "Saúde",
  leisure: "Lazer",
  salary: "Salário",
  extra: "Renda extra",
  transfer: "Transferência",
};

export type DemoTransaction = {
  id: string;
  date: IsoDate;
  description: string;
  category: DemoCategoryId;
  account: DemoAccountId;
  kind: "income" | "expense" | "transfer";
  /** Sempre positivo; o tipo define o sentido (regra do modelo financeiro). */
  amount: Cents;
  note?: string;
};

/** Movimentações de dezembro de 2026 até o dia 9 (mais recentes primeiro). */
export const DEMO_TRANSACTIONS: readonly DemoTransaction[] = [
  {
    id: "t13",
    date: d("2026-12-09"),
    description: "Padaria",
    category: "food",
    account: "wallet",
    kind: "expense",
    amount: c(2_350),
  },
  {
    id: "t12",
    date: d("2026-12-09"),
    description: "Supermercado",
    category: "food",
    account: "checking",
    kind: "expense",
    amount: c(41_237),
    note: "Compra do mês",
  },
  {
    id: "t11",
    date: d("2026-12-08"),
    description: "Farmácia",
    category: "health",
    account: "card",
    kind: "expense",
    amount: c(8_990),
  },
  {
    id: "t10",
    date: d("2026-12-08"),
    description: "Transferência para a poupança",
    category: "transfer",
    account: "checking",
    kind: "transfer",
    amount: c(100_000),
  },
  {
    id: "t09",
    date: d("2026-12-07"),
    description: "Combustível",
    category: "transport",
    account: "card",
    kind: "expense",
    amount: c(25_000),
  },
  {
    id: "t08",
    date: d("2026-12-06"),
    description: "Restaurante",
    category: "food",
    account: "card",
    kind: "expense",
    amount: c(14_780),
  },
  {
    id: "t07",
    date: d("2026-12-05"),
    description: "Projeto de design",
    category: "extra",
    account: "checking",
    kind: "income",
    amount: c(165_000),
    note: "Trabalho avulso",
  },
  {
    id: "t06",
    date: d("2026-12-05"),
    description: "Salário",
    category: "salary",
    account: "checking",
    kind: "income",
    amount: c(820_000),
  },
  {
    id: "t05",
    date: d("2026-12-04"),
    description: "Internet",
    category: "housing",
    account: "checking",
    kind: "expense",
    amount: c(9_990),
  },
  {
    id: "t04",
    date: d("2026-12-04"),
    description: "Conta de luz",
    category: "housing",
    account: "checking",
    kind: "expense",
    amount: c(18_642),
  },
  {
    id: "t03",
    date: d("2026-12-03"),
    description: "Aluguel",
    category: "housing",
    account: "checking",
    kind: "expense",
    amount: c(230_000),
  },
  {
    id: "t02",
    date: d("2026-12-02"),
    description: "Academia",
    category: "health",
    account: "checking",
    kind: "expense",
    amount: c(11_990),
  },
  {
    id: "t01",
    date: d("2026-12-01"),
    description: "Assinatura de streaming",
    category: "leisure",
    account: "card",
    kind: "expense",
    amount: c(3_990),
  },
];

function totalOf(kind: DemoTransaction["kind"]): Cents {
  return sum(DEMO_TRANSACTIONS.filter((t) => t.kind === kind).map((t) => t.amount));
}

const monthIncome = totalOf("income");
const monthExpenses = totalOf("expense");
const previousIncome = c(942_000);
const previousExpenses = c(341_210);

export const DEMO_MONTH = {
  label: "Dezembro de 2026",
  income: monthIncome,
  expenses: monthExpenses,
  result: subtract(monthIncome, monthExpenses),
  /** Mesmo período (dias 1 a 9) de novembro, para comparação justa com um mês em andamento. */
  previousSamePeriod: {
    income: previousIncome,
    expenses: previousExpenses,
    result: subtract(previousIncome, previousExpenses),
  },
  comparisonLabel: "1 a 9 de novembro",
};

export function spentInCategory(category: DemoCategoryId): Cents {
  return sum(
    DEMO_TRANSACTIONS.filter((t) => t.kind === "expense" && t.category === category).map(
      (t) => t.amount,
    ),
  );
}

export const DEMO_BUDGETS: readonly { category: DemoCategoryId; limit: Cents }[] = [
  { category: "housing", limit: c(260_000) },
  { category: "food", limit: c(150_000) },
  { category: "transport", limit: c(20_000) },
  { category: "health", limit: c(30_000) },
  { category: "leisure", limit: c(40_000) },
];

/** Receitas × despesas nos últimos 6 meses; dezembro em andamento. */
export const DEMO_MONTHLY_FLOW = [
  {
    label: "jul.",
    fullLabel: "Julho de 2026",
    values: { income: c(912_000), expenses: c(803_450) },
  },
  {
    label: "ago.",
    fullLabel: "Agosto de 2026",
    values: { income: c(912_000), expenses: c(768_920) },
  },
  {
    label: "set.",
    fullLabel: "Setembro de 2026",
    values: { income: c(958_000), expenses: c(842_310) },
  },
  {
    label: "out.",
    fullLabel: "Outubro de 2026",
    values: { income: c(935_000), expenses: c(779_640) },
  },
  {
    label: "nov.",
    fullLabel: "Novembro de 2026",
    values: { income: c(942_000), expenses: c(796_830) },
  },
  {
    label: "dez.",
    fullLabel: "Dezembro de 2026 (até dia 9)",
    values: { income: monthIncome, expenses: monthExpenses },
  },
] as const;

/** Patrimônio (contas + investimentos) no fim de cada mês; dezembro = hoje. */
export const DEMO_NET_WORTH = [
  ["jan.", "Janeiro de 2026", 5_231_000],
  ["fev.", "Fevereiro de 2026", 5_302_040],
  ["mar.", "Março de 2026", 5_388_015],
  ["abr.", "Abril de 2026", 5_410_090],
  ["mai.", "Maio de 2026", 5_541_030],
  ["jun.", "Junho de 2026", 5_622_000],
  ["jul.", "Julho de 2026", 5_710_575],
  ["ago.", "Agosto de 2026", 5_849_010],
  ["set.", "Setembro de 2026", 5_963_040],
  ["out.", "Outubro de 2026", 6_095_085],
  ["nov.", "Novembro de 2026", 6_288_020],
  ["dez.", "Dezembro de 2026 (hoje)", 6_505_140],
].map(([label, fullLabel, value]) => ({
  label: String(label),
  fullLabel: String(fullLabel),
  value: c(Number(value)),
}));

export const DEMO_INVESTMENTS: Cents = subtract(c(6_505_140), DEMO_TOTAL_BALANCE);

// ---------------------------------------------------------------------------------------------
// Cartão de crédito
// ---------------------------------------------------------------------------------------------

export const DEMO_CARD = {
  name: "Cartão Exemplo",
  billingDays: { closingDay: 5, dueDay: 12 } satisfies BillingDays,
  limit: c(1_200_000),
};

/** Compra parcelada fictícia; o cronograma vem da regra real de faturas. */
export const DEMO_INSTALLMENT_PURCHASE = {
  description: "Notebook",
  purchaseDate: d("2026-10-20"),
  total: c(479_900),
  count: 10,
};

export const DEMO_INSTALLMENT_PLAN = planInstallments({
  total: DEMO_INSTALLMENT_PURCHASE.total,
  count: DEMO_INSTALLMENT_PURCHASE.count,
  purchaseDate: DEMO_INSTALLMENT_PURCHASE.purchaseDate,
  billingDays: DEMO_CARD.billingDays,
});

/** Fatura de dezembro (fechou em 05/12, vence em 12/12): inclui a parcela 2/10. */
export const DEMO_CLOSED_STATEMENT = {
  referenceLabel: "Fatura de dezembro",
  closingDate: d("2026-12-05"),
  dueDate: d("2026-12-12"),
  total: c(241_873),
};

/** Compras no cartão depois do fechamento de 05/12 (entram na fatura de janeiro). */
export const DEMO_OPEN_STATEMENT_PURCHASES: Cents = sum(
  DEMO_TRANSACTIONS.filter(
    (t) => t.account === "card" && compareIsoDates(t.date, DEMO_CLOSED_STATEMENT.closingDate) >= 0,
  ).map((t) => t.amount),
);

/** Parcelas que ainda vão entrar em faturas futuras (depois da fatura de dezembro). */
export const DEMO_FUTURE_INSTALLMENTS = DEMO_INSTALLMENT_PLAN.filter(
  (p) => compareIsoDates(p.closingDate, DEMO_CLOSED_STATEMENT.closingDate) > 0,
);

/** Limite comprometido: fatura fechada + compras abertas + parcelas futuras. */
export const DEMO_CARD_USED: Cents = sum([
  DEMO_CLOSED_STATEMENT.total,
  DEMO_OPEN_STATEMENT_PURCHASES,
  ...DEMO_FUTURE_INSTALLMENTS.map((p) => p.amount),
]);

// ---------------------------------------------------------------------------------------------
// Próximas contas
// ---------------------------------------------------------------------------------------------

export const DEMO_UPCOMING_BILLS: readonly {
  id: string;
  description: string;
  dueDate: IsoDate;
  amount: Cents;
  account: string;
}[] = [
  {
    id: "b1",
    description: "Conta de água",
    dueDate: d("2026-12-07"),
    amount: c(9_870),
    account: "Conta corrente",
  },
  {
    id: "b2",
    description: "Condomínio",
    dueDate: d("2026-12-10"),
    amount: c(68_000),
    account: "Conta corrente",
  },
  {
    id: "b3",
    description: "Fatura do Cartão Exemplo",
    dueDate: d("2026-12-12"),
    amount: c(241_873),
    account: "Conta corrente",
  },
  {
    id: "b4",
    description: "Plano de saúde",
    dueDate: d("2026-12-15"),
    amount: c(42_390),
    account: "Conta corrente",
  },
  {
    id: "b5",
    description: "Seguro do carro",
    dueDate: d("2026-12-20"),
    amount: c(21_450),
    account: "Conta corrente",
  },
];

export function daysUntil(date: IsoDate): number {
  return daysBetween(DEMO_TODAY, date);
}
