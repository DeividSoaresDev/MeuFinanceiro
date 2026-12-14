import { CalendarRange, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";

import { CategoryIcon, getAllCategories } from "@/modules/categories";
import {
  getMonthlyTotals,
  monthlyResult,
  monthlySeries,
  monthTransactionsHref,
  recentMonths,
  totalsByCategory,
  type MonthlyCategoryTotal,
} from "@/modules/transactions";
import {
  formatYearMonth,
  todayInAppTimeZone,
  yearMonthOf,
  type YearMonth,
} from "@/shared/lib/dates";
import { ZERO_CENTS, sum } from "@/shared/lib/money";
import { AreaTrendChart } from "@/shared/ui/charts/area-trend-chart";
import { EmptyState } from "@/shared/ui/empty-state";
import { Money } from "@/shared/ui/money";
import { Panel } from "@/shared/ui/panel";
import { Skeleton } from "@/shared/ui/skeleton";

import { HistoryControls } from "./_components/history-controls";
import { parseHistoryParams } from "./_components/history-params";
import { MonthComparisonSection } from "./_components/month-comparison";

export const metadata: Metadata = { title: "Histórico · MeuFinanceiro" };

const TOP_CATEGORIES = 8;

const sumOf = (rows: readonly MonthlyCategoryTotal[]) => sum(rows.map((r) => r.total));

export default function HistoryPage({ searchParams }: PageProps<"/historico">) {
  return (
    // grid-cols-1 = minmax(0, 1fr): sem isso, a coluna cresce até a largura mínima das tabelas
    // (que rolam dentro de overflow-x-auto) e a página inteira ganha rolagem horizontal.
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6">
      <div className="grid gap-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Histórico</h1>
        <p className="text-sm text-muted-foreground">
          Meses anteriores, evolução das despesas e comparação entre períodos.
        </p>
      </div>
      <Suspense fallback={<HistorySkeleton />}>
        <HistoryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function HistoryContent({ searchParams }: Pick<PageProps<"/historico">, "searchParams">) {
  // "Hoje" só no momento da requisição, nunca na pré-renderização (Cache Components).
  const raw = await searchParams;
  await io();
  const currentMonth = yearMonthOf(todayInAppTimeZone());
  const params = parseHistoryParams(raw, currentMonth);
  const months = recentMonths(params.end, params.length);
  const firstMonth = months[0] ?? params.end;

  const [rows, rowsA, rowsB, categories] = await Promise.all([
    getMonthlyTotals(firstMonth, params.end),
    getMonthlyTotals(params.compareA, params.compareA),
    getMonthlyTotals(params.compareB, params.compareB),
    getAllCategories(),
  ]);

  const category = params.categoryId
    ? categories.find((c) => c.id === params.categoryId && c.kind === "expense")
    : undefined;
  const series = monthlySeries(rows, months);
  const categorySeries = category
    ? months.map((month) =>
        sumOf(
          rows.filter(
            (r) => r.month === month && r.kind === "expense" && r.categoryId === category.id,
          ),
        ),
      )
    : null;
  const totals = {
    income: sumOf(rows.filter((r) => r.kind === "income")),
    expense: sumOf(rows.filter((r) => r.kind === "expense")),
  };
  const top = totalsByCategory(rows, "expense").slice(0, TOP_CATEGORIES);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const periodLabel = `${formatYearMonth(firstMonth)} a ${formatYearMonth(params.end)}`;
  const empty = rows.length === 0;

  return (
    <div className="grid grid-cols-1 gap-6">
      <HistoryControls params={params} currentMonth={currentMonth} categories={categories} />

      <section
        aria-label="Totais do período"
        className="grid grid-cols-1 gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-3 sm:p-5"
      >
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Receitas no período</span>
          <Money value={totals.income} size="lg" />
        </div>
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Despesas no período</span>
          <Money value={totals.expense} size="lg" />
        </div>
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Resultado do período</span>
          <Money value={monthlyResult(totals.income, totals.expense)} tone="result" size="lg" />
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-3">
          {params.length} meses, de {periodLabel}. Resultado = receitas registradas − despesas
          registradas.
        </p>
      </section>

      {empty ? (
        <EmptyState
          icon={CalendarRange}
          title="Nenhuma movimentação neste período"
          description="Escolha outro período ou registre receitas e despesas para ver o histórico."
        />
      ) : (
        <>
          <Panel
            title={category ? `Evolução das despesas em ${category.name}` : "Evolução das despesas"}
            description={`Despesas registradas por mês, de ${periodLabel}`}
            headingLevel={2}
          >
            <AreaTrendChart
              seriesLabel={category ? `Despesas em ${category.name}` : "Despesas"}
              color="var(--chart-2)"
              description={`Despesas${category ? ` em ${category.name}` : ""} por mês, de ${periodLabel}.`}
              points={months.map((month, i) => ({
                label: formatYearMonth(month, "short"),
                fullLabel: formatYearMonth(month, "long", true),
                value: (categorySeries ? categorySeries[i] : series[i]?.expense) ?? ZERO_CENTS,
              }))}
            />
          </Panel>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Panel
              className="lg:col-span-7"
              title="Mês a mês"
              description="Do mais recente para o mais antigo"
              headingLevel={2}
            >
              {/* relative: os textos sr-only (absolutos) ficam presos ao quadro rolável. */}
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[28rem] text-sm">
                  <caption className="sr-only">
                    Receitas, despesas e resultado por mês, de {periodLabel}
                  </caption>
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Mês
                      </th>
                      <th scope="col" className="py-2 pl-3 text-right font-medium">
                        Receitas
                      </th>
                      <th scope="col" className="py-2 pl-3 text-right font-medium">
                        Despesas
                      </th>
                      <th scope="col" className="py-2 pl-3 text-right font-medium">
                        Resultado
                      </th>
                      <th scope="col" className="w-8 py-2">
                        <span className="sr-only">Abrir</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...series].reverse().map((s) => (
                      <tr key={s.month} className="border-b last:border-0">
                        <th scope="row" className="py-2.5 pr-3 text-left font-medium">
                          {formatYearMonth(s.month, "shortYear")}
                        </th>
                        <td className="py-2.5 pl-3 text-right">
                          <Money value={s.income} size="sm" />
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <Money value={s.expense} size="sm" />
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <Money value={s.result} tone="result" size="sm" className="font-medium" />
                        </td>
                        <td className="py-1 text-right">
                          <MonthLink month={s.month} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel
              className="lg:col-span-5"
              title="Categorias com maiores gastos"
              description={`Soma de ${periodLabel}`}
              headingLevel={2}
            >
              {top.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma despesa no período.</p>
              ) : (
                <ol className="grid gap-2">
                  {top.map((item, index) => {
                    const c = byId.get(item.categoryId);
                    return (
                      <li key={item.categoryId} className="flex items-center gap-3">
                        <span className="w-5 text-right text-xs text-muted-foreground tabular-nums">
                          {index + 1}
                        </span>
                        <CategoryIcon icon={c?.icon ?? "other"} className="size-8" />
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {c?.name ?? "Categoria"}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {item.share}%
                        </span>
                        <Money value={item.total} size="sm" className="font-medium" />
                      </li>
                    );
                  })}
                </ol>
              )}
            </Panel>
          </div>
        </>
      )}

      <Panel
        title="Comparar meses"
        description="Receitas, despesas, resultado e categorias lado a lado"
        headingLevel={2}
      >
        <MonthComparisonSection
          params={params}
          currentMonth={currentMonth}
          rowsA={rowsA}
          rowsB={rowsB}
          categories={categories}
        />
      </Panel>
    </div>
  );
}

function MonthLink({ month }: { month: YearMonth }) {
  return (
    <Link
      href={monthTransactionsHref(month)}
      aria-label={`Ver movimentações de ${formatYearMonth(month)}`}
      className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}

function HistorySkeleton() {
  return (
    <div className="grid gap-4" aria-hidden>
      <Skeleton className="h-20 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
