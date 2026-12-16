import type { Metadata } from "next";
import { io } from "next/cache";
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
import { SeriesKey, type ChartSeries } from "@/shared/ui/charts/chart-parts";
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

const SERIES: readonly ChartSeries[] = [
  { key: "income", label: "Receitas", color: "var(--chart-1)", sign: "+" },
  { key: "expense", label: "Despesas", color: "var(--chart-2)", sign: "−" },
];
const RESULT_LINE = { key: "result", label: "Resultado" };

/*
 * Hierarquia: o Resultado do mês domina (a única superfície com caixa e gravura). Limites e
 * gastos por categoria ficam na coluna secundária, mais estreita e sem caixa, cada um ao lado de
 * um bloco principal de altura parecida (Resultado; últimas movimentações); receitas × despesas
 * ocupa a largura toda entre as duas faixas.
 */
const COLUMNS = "lg:grid-cols-[minmax(0,1.65fr)_minmax(17rem,1fr)]";

export default function DashboardPage({ searchParams }: PageProps<"/painel">) {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 lg:gap-14">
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
        <h1 className="text-2xl font-semibold tracking-tight">Painel</h1>
        <MonthNav
          label={formatYearMonth(month, "long", true)}
          previousHref={hrefFor(previous, currentMonth)}
          previousLabel={formatYearMonth(previous)}
          nextHref={month < currentMonth ? hrefFor(next, currentMonth) : null}
          nextLabel={formatYearMonth(next)}
        />
      </div>

      {passwordChanged && (
        <p role="status" className="-mt-4 rounded-md bg-positive-soft px-4 py-3 text-sm">
          Senha alterada.
        </p>
      )}

      <div className={`grid items-start gap-10 lg:gap-12 xl:gap-16 ${COLUMNS}`}>
        <ResultCard month={month} summary={summary} comparison={comparison} />
        <Panel variant="plain" title="Limites" href={planningHref} headingLevel={2}>
          <BudgetHighlights overview={budgets} planningHref={planningHref} />
        </Panel>
      </div>

      <Panel
        variant="plain"
        title={
          <>
            <SeriesKey color="var(--chart-1)" />
            Receitas × <SeriesKey color="var(--chart-2)" className="ml-0.5" />
            despesas
          </>
        }
        href="/historico"
        headingLevel={2}
        bodyClassName="pt-6"
      >
        <GroupedBarChart
          series={SERIES}
          line={RESULT_LINE}
          description={`Receitas, despesas e resultado registrados por mês, de ${formatYearMonth(firstMonth)} a ${formatYearMonth(month)}.`}
          rows={series.map((s) => ({
            label: formatYearMonth(s.month, "short"),
            fullLabel: formatYearMonth(s.month, "long", true),
            values: { income: s.income, expense: s.expense, result: s.result },
          }))}
        />
      </Panel>

      {/* No celular, os gastos por categoria vêm antes da lista (resumo antes do detalhe). */}
      <div className={`grid items-start gap-10 lg:gap-12 xl:gap-16 ${COLUMNS}`}>
        <Panel variant="plain" title="Últimas movimentações" href="/movimentacoes" headingLevel={2}>
          <RecentTransactions items={recent} categories={categories} today={today} />
        </Panel>
        <Panel
          variant="plain"
          title="Gastos por categoria"
          href={monthTransactionsHref(month, { kind: "expense" })}
          headingLevel={2}
          className="max-lg:order-first"
        >
          <CategorySpending month={month} totals={spending} categories={categories} />
        </Panel>
      </div>
    </>
  );
}

/** Mesma forma do painel real: cabeçalho, Resultado + coluna secundária, gráfico, lista. */
function DashboardSkeleton() {
  const section = (rows: number) => (
    <div className="grid gap-4 border-t pt-4">
      <Skeleton className="h-5 w-40" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="grid gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-0.5 w-full" />
        </div>
      ))}
    </div>
  );
  return (
    <div className="grid gap-10 lg:gap-14" aria-hidden>
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-10 w-56" />
      </div>
      <div className={`grid items-start gap-10 lg:gap-12 xl:gap-16 ${COLUMNS}`}>
        <Skeleton className="h-80 rounded-xl" />
        {section(3)}
      </div>
      <div className="grid gap-6 border-t pt-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-[260px] w-full rounded-sm" />
      </div>
    </div>
  );
}
