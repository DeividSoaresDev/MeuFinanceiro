import { CreditCard, TriangleAlert } from "lucide-react";
import { cn } from "cn";

import {
  type IsoDate,
  type YearMonth,
  compareIsoDates,
  daysBetween,
  firstDayOfMonth,
  formatCalendarDate,
  lastDayOfMonth,
  yearMonthOf,
} from "@/shared/lib/dates";
import { percentOf, subtract } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import { Money } from "@/shared/ui/money";
import { Panel } from "@/shared/ui/panel";
import { UsageMeter, usageStatus } from "@/shared/ui/usage-meter";

import {
  DEMO_BUDGETS,
  DEMO_CARD,
  DEMO_CARD_USED,
  DEMO_CATEGORIES,
  DEMO_CLOSED_STATEMENT,
  DEMO_INSTALLMENT_PLAN,
  DEMO_INSTALLMENT_PURCHASE,
  DEMO_OPEN_STATEMENT_PURCHASES,
  DEMO_TODAY,
  spentInCategory,
} from "../_data/fictitious";
import { CategoryIcon } from "./category-icon";
import { SectionHeading } from "./demo-shell";

export function Planning() {
  return (
    <section aria-labelledby="planejamento" className="grid grid-cols-1 gap-6">
      <SectionHeading
        id="planejamento"
        title="Planejamento"
        description="Orçamentos por categoria e limite do cartão. Os medidores mudam de estado em 80% e em 100%, sempre com ícone e texto, além da cor."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Budgets className="lg:col-span-7" />
        <CardStatement className="lg:col-span-5" />
      </div>
    </section>
  );
}

function Budgets({ className }: { className?: string }) {
  const budgets = DEMO_BUDGETS.map((b) => {
    const spent = spentInCategory(b.category);
    return { ...b, spent, status: usageStatus(percentOf(spent, b.limit)) };
  });
  const daysLeft = daysBetween(DEMO_TODAY, lastDayOfMonth(yearMonthOf(DEMO_TODAY)));
  const over = budgets.filter((b) => b.status === "over").length;
  const near = budgets.filter((b) => b.status === "warning").length;

  return (
    <Panel className={className} title="Orçamentos de dezembro" description="Gasto até o dia 9">
      {(over > 0 || near > 0) && (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p>
            {over > 0 && (
              <>
                <strong className="font-semibold">
                  {over} {over === 1 ? "categoria passou" : "categorias passaram"} do limite
                </strong>
                {near > 0 ? " e " : "."}
              </>
            )}
            {near > 0 && (
              <>
                {near} {near === 1 ? "está perto" : "estão perto"} do limite.
              </>
            )}{" "}
            <span className="text-muted-foreground">Ainda faltam {daysLeft} dias no mês.</span>
          </p>
        </div>
      )}
      <ul className="grid gap-5">
        {budgets.map((b) => (
          <li key={b.category} className="flex items-start gap-3.5">
            <CategoryIcon category={b.category} className="mt-0.5" />
            <UsageMeter
              label={DEMO_CATEGORIES[b.category]}
              used={b.spent}
              limit={b.limit}
              className="flex-1"
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** "novembro de 2026"; com `capitalized`, "Novembro de 2026" (início de linha). */
function monthName(referenceMonth: YearMonth, capitalized = true): string {
  const text = formatCalendarDate(firstDayOfMonth(referenceMonth), {
    month: "long",
    year: "numeric",
  });
  return capitalized ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function CardStatement({ className }: { className?: string }) {
  const available = subtract(DEMO_CARD.limit, DEMO_CARD_USED);
  const shortDate = (date: IsoDate) =>
    formatCalendarDate(date, { day: "numeric", month: "short" }).replace(".", "");
  const visible = DEMO_INSTALLMENT_PLAN.slice(0, 5);
  const remaining = DEMO_INSTALLMENT_PLAN.length - visible.length;
  const lastInstallment = DEMO_INSTALLMENT_PLAN.at(-1);
  const daysToDue = daysBetween(DEMO_TODAY, DEMO_CLOSED_STATEMENT.dueDate);
  const dueLabel =
    daysToDue === 0
      ? "Vence hoje"
      : daysToDue === 1
        ? "Vence amanhã"
        : `Vence em ${daysToDue} dias`;

  return (
    <Panel
      className={className}
      title={DEMO_CARD.name}
      description={`Fecha dia ${DEMO_CARD.billingDays.closingDay}, vence dia ${DEMO_CARD.billingDays.dueDay}`}
      action={
        <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <CreditCard className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
        </span>
      }
    >
      <div className="grid gap-6">
        <div className="rounded-lg border bg-background p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">{DEMO_CLOSED_STATEMENT.referenceLabel}</p>
              <p className="text-xs text-muted-foreground">
                Fechou em {shortDate(DEMO_CLOSED_STATEMENT.closingDate)}, vence em{" "}
                {shortDate(DEMO_CLOSED_STATEMENT.dueDate)}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning">
              {dueLabel}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <Money value={DEMO_CLOSED_STATEMENT.total} size="lg" />
            <Button variant="outline" size="sm">
              Registrar pagamento
            </Button>
          </div>
          <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
            Fatura de janeiro, ainda aberta:{" "}
            <Money value={DEMO_OPEN_STATEMENT_PURCHASES} size="sm" className="text-foreground" />{" "}
            até agora
          </p>
        </div>

        <div className="grid gap-2">
          <UsageMeter label="Limite comprometido" used={DEMO_CARD_USED} limit={DEMO_CARD.limit} />
          <p className="text-sm text-muted-foreground">
            Disponível:{" "}
            <Money value={available} size="sm" className="font-medium text-foreground" />
          </p>
        </div>

        <div className="grid gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium">
              {DEMO_INSTALLMENT_PURCHASE.description} em {DEMO_INSTALLMENT_PURCHASE.count}x
            </p>
            <Money
              value={DEMO_INSTALLMENT_PURCHASE.total}
              size="sm"
              className="text-muted-foreground"
            />
          </div>
          <table className="w-full text-sm">
            <caption className="sr-only">
              Parcelas da compra fictícia de {DEMO_INSTALLMENT_PURCHASE.description}
            </caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Parcela</th>
                <th scope="col">Fatura</th>
                <th scope="col">Valor</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const order = compareIsoDates(p.closingDate, DEMO_CLOSED_STATEMENT.closingDate);
                const paid = order < 0;
                const current = order === 0;
                return (
                  <tr
                    key={p.number}
                    className={cn("border-b last:border-0", paid && "text-muted-foreground")}
                  >
                    <td className="py-2 pr-3 tabular-nums">
                      {p.number}/{p.count}
                    </td>
                    <td className="py-2 pr-3">
                      <span>{monthName(p.referenceMonth)}</span>
                      {paid && <span className="ml-2 text-xs">paga</span>}
                      {current && <span className="ml-2 text-xs text-primary">fatura atual</span>}
                    </td>
                    <td className="py-2 text-right">
                      <Money value={p.amount} size="sm" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {remaining > 0 && lastInstallment && (
            <p className="text-xs text-muted-foreground">
              E mais {remaining} parcelas até {monthName(lastInstallment.referenceMonth, false)}.
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}
