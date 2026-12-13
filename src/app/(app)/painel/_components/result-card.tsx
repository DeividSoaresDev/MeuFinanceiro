import type { MonthComparisonData } from "@/modules/transactions";
import { addMonthsToYearMonth, formatYearMonth, type YearMonth } from "@/shared/lib/dates";
import type { MonthlySummary } from "@/modules/transactions";
import { Guilloche } from "@/shared/ui/guilloche";
import { Money } from "@/shared/ui/money";
import { Trend } from "@/shared/ui/trend";

/**
 * Cartão do Resultado do mês (com o guilloché, elemento de assinatura: um por tela).
 * Resultado = receitas registradas − despesas registradas do mês. Nada mais entra na conta.
 */
export function ResultCard({
  month,
  summary,
  comparison,
}: {
  month: YearMonth;
  /** Totais do mês inteiro (tudo o que foi registrado com data no mês). */
  summary: MonthlySummary;
  comparison: MonthComparisonData;
}) {
  const previousMonth = formatYearMonth(addMonthsToYearMonth(month, -1));
  const { window, current, previous } = comparison;
  const label = window.partial
    ? `o mesmo período de ${previousMonth}`
    : formatYearMonth(addMonthsToYearMonth(month, -1));

  return (
    <section
      aria-labelledby="resultado-titulo"
      className="relative isolate overflow-hidden rounded-2xl border bg-note px-5 pt-6 pb-5 sm:px-8 sm:pt-8"
    >
      <Guilloche className="absolute inset-0 -z-10 size-full" />
      <h2 id="resultado-titulo" className="text-sm font-medium text-muted-foreground">
        Resultado do mês
      </h2>
      <Money value={summary.result} tone="result" size="display" className="mt-3 block" />
      <p className="mt-2 text-sm text-muted-foreground">
        Receitas registradas − despesas registradas em {formatYearMonth(month)}.
      </p>
      <Trend
        className="mt-1"
        current={current.result}
        previous={previous.result}
        goodWhen="up"
        comparisonLabel={label}
      />

      <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-foreground/10 pt-4 sm:grid-cols-2">
        <div className="grid gap-1">
          <dt className="text-xs text-muted-foreground">Receitas do mês</dt>
          <dd className="grid gap-1">
            <Money value={summary.income} size="lg" />
            <Trend
              current={current.income}
              previous={previous.income}
              goodWhen="up"
              comparisonLabel={label}
            />
          </dd>
        </div>
        <div className="grid gap-1">
          <dt className="text-xs text-muted-foreground">Despesas do mês</dt>
          <dd className="grid gap-1">
            <Money value={summary.expense} size="lg" />
            <Trend
              current={current.expense}
              previous={previous.expense}
              goodWhen="down"
              comparisonLabel={label}
            />
          </dd>
        </div>
      </dl>
      {window.partial && (
        <p className="mt-4 text-xs text-muted-foreground">
          Comparação do dia 1 ao dia {window.untilDay}, com o mesmo período de {previousMonth}.
        </p>
      )}
    </section>
  );
}
