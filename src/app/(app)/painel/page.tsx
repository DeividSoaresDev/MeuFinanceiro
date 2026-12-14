import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";

import { getBudgetOverview } from "@/modules/budgets";
import { getAllCategories } from "@/modules/categories";
import {
  RecentTransactions,
  getMonthComparison,
  getMonthlyTotals,
  getRecentTransactions,
  monthFromParam,
  monthlySeries,
  monthTransactionsHref,
  recentMonths,
  totalsByCategory,
} from "@/modules/transactions";
import {
  addMonthsToYearMonth,
  formatYearMonth,
  todayInAppTimeZone,
  yearMonthOf,
  type YearMonth,
} from "@/shared/lib/dates";
import { GroupedBarChart } from "@/shared/ui/charts/grouped-bar-chart";
import { MonthNav } from "@/shared/ui/month-nav";
import { Panel } from "@/shared/ui/panel";
import { Skeleton } from "@/shared/ui/skeleton";

import { BudgetHighlights } from "./_components/budget-highlights";
import { CategorySpending } from "./_components/category-spending";
import { ResultCard } from "./_components/result-card";

export const metadata: Metadata = { title: "Painel · MeuFinanceiro" };

const PATH = "/painel";
const CHART_MONTHS = 6;
const RECENT = 6;

const hrefFor = (month: YearMonth, current: YearMonth) =>
  month === current ? PATH : `${PATH}?mes=${month}`;

const SERIES = [
  { key: "income", label: "Receitas", color: "var(--chart-1)" },
  { key: "expense", label: "Despesas", color: "var(--chart-2)" },
];

export default function DashboardPage({ searchParams }: PageProps<"/painel">) {
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DashboardContent({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const params = await searchParams;
  await io(); // "hoje" só no momento da requisição, nunca na pré-renderização
  const today = todayInAppTimeZone();
  const currentMonth = yearMonthOf(today);
  const requested = monthFromParam(params.mes, currentMonth);
  const month = requested > currentMonth ? currentMonth : requested;
  const months = recentMonths(month, CHART_MONTHS);
  const firstMonth = months[0] ?? month;

  const [rows, comparison, recent, categories, budgets] = await Promise.all([
    getMonthlyTotals(firstMonth, month),
    getMonthComparison(month),
    getRecentTransactions(RECENT),
    getAllCategories(),
    getBudgetOverview(month),
  ]);

  const series = monthlySeries(rows, months);
  const summary = series[series.length - 1] ?? {
    month,
    income: comparison.current.income,
    expense: comparison.current.expense,
    result: comparison.current.result,
  };
  const spending = totalsByCategory(
    rows.filter((r) => r.month === month),
    "expense",
  );
  const previous = addMonthsToYearMonth(month, -1);
  const next = addMonthsToYearMonth(month, 1);
  const passwordChanged = params.senha === "alterada";
  const planningHref = month === currentMonth ? "/planejamento" : `/planejamento?mes=${month}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Painel</h1>
        <MonthNav
          label={formatYearMonth(month, "long", true)}
          previousHref={hrefFor(previous, currentMonth)}
          previousLabel={formatYearMonth(previous)}
          nextHref={month < currentMonth ? hrefFor(next, currentMonth) : null}
          nextLabel={formatYearMonth(next)}
        />
      </div>

      {passwordChanged && (
        <p role="status" className="rounded-lg bg-positive-soft px-4 py-3 text-sm">
          Senha alterada.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ResultCard month={month} summary={summary} comparison={comparison} />
        </div>
        <Panel
          className="lg:col-span-5"
          title="Limites do mês"
          description="Limite restante do orçamento por categoria"
          headingLevel={2}
          action={<SeeAll href={planningHref} label="Planejamento" />}
        >
          <BudgetHighlights overview={budgets} planningHref={planningHref} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-7"
          title="Receitas × despesas"
          description={`Últimos ${CHART_MONTHS} meses, até ${formatYearMonth(month)}`}
          headingLevel={2}
          action={<SeeAll href="/historico" label="Histórico" />}
        >
          <GroupedBarChart
            series={SERIES}
            description={`Receitas e despesas registradas por mês, de ${formatYearMonth(firstMonth)} a ${formatYearMonth(month)}.`}
            rows={series.map((s) => ({
              label: formatYearMonth(s.month, "short"),
              fullLabel: formatYearMonth(s.month, "long", true),
              values: { income: s.income, expense: s.expense },
            }))}
          />
        </Panel>
        <Panel
          className="lg:col-span-5"
          title="Gastos por categoria"
          description={formatYearMonth(month, "long", true)}
          headingLevel={2}
          action={
            <SeeAll
              href={monthTransactionsHref(month, { kind: "expense" })}
              label="Despesas do mês"
            />
          }
        >
          <CategorySpending month={month} totals={spending} categories={categories} />
        </Panel>
      </div>

      <Panel
        title="Últimas movimentações"
        description="As mais recentes que você registrou"
        headingLevel={2}
        action={<SeeAll href="/movimentacoes" label="Movimentações" />}
      >
        <RecentTransactions items={recent} categories={categories} today={today} />
      </Panel>
    </>
  );
}

function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="sr-only">Ver </span>
      {label}
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-4" aria-hidden>
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-10 w-48" />
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-72 rounded-2xl lg:col-span-7" />
        <Skeleton className="h-72 rounded-xl lg:col-span-5" />
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-xl lg:col-span-7" />
        <Skeleton className="h-80 rounded-xl lg:col-span-5" />
      </div>
    </div>
  );
}
