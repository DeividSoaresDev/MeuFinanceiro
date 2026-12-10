import { ChevronDown, CircleAlert, Clock, OctagonAlert, Plus } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";

import { formatCalendarDate, parseIsoDate } from "@/shared/lib/dates";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { AreaTrendChart } from "@/shared/ui/charts/area-trend-chart";
import { GroupedBarChart } from "@/shared/ui/charts/grouped-bar-chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Guilloche } from "@/shared/ui/guilloche";
import { Money } from "@/shared/ui/money";
import { Panel } from "@/shared/ui/panel";
import { Trend } from "@/shared/ui/trend";

import {
  DEMO_ACCOUNTS,
  DEMO_MONTH,
  DEMO_MONTHLY_FLOW,
  DEMO_NET_WORTH,
  DEMO_TOTAL_BALANCE,
  DEMO_TRANSACTIONS,
  DEMO_UPCOMING_BILLS,
  daysUntil,
} from "../_data/fictitious";
import { SectionHeading } from "./demo-shell";
import { StatementList } from "./statement-list";

export function Overview() {
  const firstNetWorth = DEMO_NET_WORTH[0];
  const lastNetWorth = DEMO_NET_WORTH[DEMO_NET_WORTH.length - 1];

  return (
    <section aria-labelledby="painel" className="grid grid-cols-1 gap-6">
      <SectionHeading
        id="painel"
        title="Painel"
        description="Dezembro de 2026, até o dia 9. Uma composição real das peças da identidade: saldo, resumo do mês, gráficos, extrato e contas a pagar."
        aside={<NewEntryMenu />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <BalanceNote className="lg:col-span-7" />
        <MonthSummary className="lg:col-span-5" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-7"
          title="Evolução do patrimônio"
          description="Contas e investimentos no fim de cada mês de 2026"
          action={lastNetWorth && <Money value={lastNetWorth.value} size="lg" />}
        >
          {firstNetWorth && lastNetWorth && (
            <Trend
              current={lastNetWorth.value}
              previous={firstNetWorth.value}
              goodWhen="up"
              comparisonLabel="janeiro"
              className="-mt-2 mb-4"
            />
          )}
          <AreaTrendChart
            points={DEMO_NET_WORTH}
            seriesLabel="Patrimônio"
            description="Patrimônio fictício de janeiro a dezembro de 2026, crescendo de cerca de R$ 52 mil para R$ 65 mil."
          />
        </Panel>

        <Panel
          className="lg:col-span-5"
          title="Receitas e despesas"
          description="Últimos 6 meses. Dezembro ainda em andamento."
        >
          <GroupedBarChart
            rows={DEMO_MONTHLY_FLOW}
            series={[
              { key: "income", label: "Receitas", color: "var(--chart-1)" },
              { key: "expenses", label: "Despesas", color: "var(--chart-2)" },
            ]}
            description="Receitas e despesas fictícias por mês, de julho a dezembro de 2026. As receitas superam as despesas em todos os meses."
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-7"
          title="Últimas movimentações"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="#movimentacoes">Ver todas</Link>
            </Button>
          }
          bodyClassName="px-0 sm:px-0 pb-2"
        >
          <StatementList transactions={DEMO_TRANSACTIONS.slice(0, 6)} />
        </Panel>
        <UpcomingBills className="lg:col-span-5" />
      </div>
    </section>
  );
}

function NewEntryMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="lg" className="h-10 px-4">
          <Plus aria-hidden data-icon="inline-start" />
          Nova movimentação
          <ChevronDown aria-hidden className="opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Demonstração
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="#formulario">Nova despesa</Link>
        </DropdownMenuItem>
        <DropdownMenuItem disabled>Nova receita</DropdownMenuItem>
        <DropdownMenuItem disabled>Transferência entre contas</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>Importar extrato (OFX ou CSV)</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Cartão de saldo: a "cédula", o único elemento com gravura. */
function BalanceNote({ className }: { className?: string }) {
  const accounts = DEMO_ACCOUNTS.filter((a) => a.balance !== undefined);
  return (
    <section
      aria-labelledby="saldo-titulo"
      className={cn(
        "relative isolate overflow-hidden rounded-2xl border bg-note px-6 pt-6 pb-5 sm:px-8 sm:pt-8",
        className,
      )}
    >
      <Guilloche className="absolute inset-0 -z-10 size-full" />
      <div className="flex items-center justify-between gap-3">
        <h3 id="saldo-titulo" className="text-sm font-medium text-muted-foreground">
          Saldo em contas
        </h3>
        <Badge variant="outline" className="bg-card/70 font-normal text-muted-foreground">
          Valores fictícios
        </Badge>
      </div>
      <Money value={DEMO_TOTAL_BALANCE} size="display" className="mt-3 block" />
      <p className="mt-2 text-sm text-muted-foreground">
        Somando {accounts.length} contas. Investimentos aparecem no patrimônio.
      </p>
      <dl className="mt-8 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-foreground/10 pt-4 sm:grid-cols-3">
        {accounts.map((account) => (
          <div
            key={account.id}
            className="flex items-baseline justify-between gap-3 sm:grid sm:gap-0.5"
          >
            <dt className="text-xs text-muted-foreground">{account.name}</dt>
            <dd className="text-sm font-medium">
              {account.balance !== undefined && <Money value={account.balance} size="sm" />}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function MonthSummary({ className }: { className?: string }) {
  const previous = DEMO_MONTH.previousSamePeriod;
  const rows = [
    {
      label: "Receitas do mês",
      value: DEMO_MONTH.income,
      previous: previous.income,
      tone: "flow" as const,
      goodWhen: "up" as const,
    },
    {
      label: "Despesas do mês",
      value: DEMO_MONTH.expenses,
      previous: previous.expenses,
      tone: "neutral" as const,
      goodWhen: "down" as const,
    },
    {
      label: "Resultado do mês",
      value: DEMO_MONTH.result,
      previous: previous.result,
      tone: "balance" as const,
      goodWhen: "up" as const,
    },
  ];

  return (
    <Panel
      className={className}
      title="Resumo de dezembro"
      description={`Comparado com ${DEMO_MONTH.comparisonLabel}`}
      bodyClassName="pt-2"
    >
      <dl className="divide-y">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 py-3.5 first:pt-2 last:pb-0">
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd className="grid gap-1">
              <Money value={row.value} tone={row.tone} size="lg" />
              <Trend
                current={row.value}
                previous={row.previous}
                goodWhen={row.goodWhen}
                comparisonLabel={DEMO_MONTH.comparisonLabel}
              />
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function UpcomingBills({ className }: { className?: string }) {
  return (
    <Panel
      className={className}
      title="Próximas contas"
      description="Vencimentos de dezembro"
      bodyClassName="px-0 sm:px-0 pb-2"
    >
      <ul className="divide-y">
        {DEMO_UPCOMING_BILLS.map((bill) => {
          const days = daysUntil(bill.dueDate);
          const { day } = parseIsoDate(bill.dueDate);
          const status =
            days < 0
              ? {
                  text: `Atrasada há ${-days} ${-days === 1 ? "dia" : "dias"}`,
                  Icon: OctagonAlert,
                  cls: "text-negative",
                }
              : days === 0
                ? { text: "Vence hoje", Icon: CircleAlert, cls: "text-warning" }
                : days === 1
                  ? { text: "Vence amanhã", Icon: CircleAlert, cls: "text-warning" }
                  : { text: `Vence em ${days} dias`, Icon: Clock, cls: "text-muted-foreground" };
          return (
            <li key={bill.id} className="flex items-center gap-4 px-5 py-3 sm:px-6">
              <div
                className="flex w-11 shrink-0 flex-col items-center rounded-lg border bg-background py-1 leading-none"
                aria-hidden
              >
                <span className="font-display text-lg font-medium tabular-nums">{day}</span>
                <span className="text-2xs text-muted-foreground">
                  {formatCalendarDate(bill.dueDate, { month: "short" })}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{bill.description}</p>
                <p className={cn("mt-0.5 flex items-center gap-1 text-xs", status.cls)}>
                  <status.Icon className="size-3.5" aria-hidden />
                  <span>
                    {status.text}
                    <span className="sr-only">, {formatCalendarDate(bill.dueDate)}</span>
                  </span>
                </p>
              </div>
              <Money value={bill.amount} size="sm" className="font-medium" />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
