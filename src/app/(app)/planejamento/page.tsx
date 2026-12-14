import { CircleAlert, Info, OctagonAlert } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";

import { BudgetList, getBudgetOverview, type BudgetOverview } from "@/modules/budgets";
import { monthFromParam } from "@/modules/transactions";
import {
  addMonthsToYearMonth,
  formatYearMonth,
  todayInAppTimeZone,
  yearMonthOf,
  type YearMonth,
} from "@/shared/lib/dates";
import { Money } from "@/shared/ui/money";
import { MonthNav } from "@/shared/ui/month-nav";
import { Skeleton } from "@/shared/ui/skeleton";

export const metadata: Metadata = { title: "Planejamento · MeuFinanceiro" };

const PATH = "/planejamento";
const hrefFor = (month: YearMonth, current: YearMonth) =>
  month === current ? PATH : `${PATH}?mes=${month}`;

export default function PlanningPage({ searchParams }: PageProps<"/planejamento">) {
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div className="grid gap-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Planejamento</h1>
        <p className="text-sm text-muted-foreground">
          Limite mensal por categoria de despesa. Cada limite vale até ser alterado.
        </p>
      </div>
      <Suspense fallback={<PlanningSkeleton />}>
        <PlanningContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PlanningContent({ searchParams }: Pick<PageProps<"/planejamento">, "searchParams">) {
  // "Hoje" só no momento da requisição, nunca na pré-renderização (Cache Components).
  const raw = await searchParams;
  await io();
  const currentMonth = yearMonthOf(todayInAppTimeZone());
  const requested = monthFromParam(raw.mes, currentMonth);
  // Planejamento olha o mês atual e os anteriores; meses futuros não têm o que acompanhar.
  const month = requested > currentMonth ? currentMonth : requested;
  const overview = await getBudgetOverview(month);
  const previous = addMonthsToYearMonth(month, -1);
  const next = addMonthsToYearMonth(month, 1);

  return (
    <div className="grid gap-6">
      <MonthNav
        className="justify-self-center sm:justify-self-start"
        label={formatYearMonth(month, "long", true)}
        previousHref={hrefFor(previous, currentMonth)}
        previousLabel={formatYearMonth(previous)}
        nextHref={month < currentMonth ? hrefFor(next, currentMonth) : null}
        nextLabel={formatYearMonth(next)}
      />

      {!overview.editable && (
        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>
            Mês encerrado: os limites aparecem como estavam em {formatYearMonth(month)}. Para mudar
            um limite, volte ao{" "}
            <Link href={PATH} className="font-medium underline underline-offset-4">
              mês atual
            </Link>
            .
          </span>
        </p>
      )}

      <PlanningSummary overview={overview} />
      <BudgetList overview={overview} />
    </div>
  );
}

function PlanningSummary({ overview }: { overview: BudgetOverview }) {
  const { summary } = overview;
  if (summary.limited === 0) {
    return (
      <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
        {overview.editable
          ? "Nenhuma categoria tem limite neste mês. Use “Definir limite” para acompanhar quanto ainda pode gastar em cada uma."
          : "Nenhuma categoria tinha limite neste mês."}
      </p>
    );
  }
  return (
    <section
      aria-label="Resumo dos limites do mês"
      className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5"
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Soma dos limites</span>
          <Money value={summary.totalLimit} size="lg" />
        </div>
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Gasto nessas categorias</span>
          <Money value={summary.spentInLimited} size="lg" />
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li className="text-muted-foreground">
          {summary.limited}{" "}
          {summary.limited === 1 ? "categoria com limite" : "categorias com limite"}
        </li>
        {summary.warning > 0 && (
          <li className="flex items-center gap-1.5 text-warning">
            <CircleAlert className="size-4" aria-hidden />
            {summary.warning} perto do limite
          </li>
        )}
        {summary.over > 0 && (
          <li className="flex items-center gap-1.5 text-negative">
            <OctagonAlert className="size-4" aria-hidden />
            {summary.over} {summary.over === 1 ? "ultrapassou" : "ultrapassaram"} o limite
          </li>
        )}
      </ul>
    </section>
  );
}

function PlanningSkeleton() {
  return (
    <div className="grid gap-4" aria-hidden>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
