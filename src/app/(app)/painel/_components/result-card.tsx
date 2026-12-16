import type { MonthComparisonData, MonthlySummary } from "@/modules/transactions";
import { addMonthsToYearMonth, formatYearMonth, type YearMonth } from "@/shared/lib/dates";
import { Guilloche } from "@/shared/ui/guilloche";
import { Money } from "@/shared/ui/money";
import { Trend } from "@/shared/ui/trend";

/**
 * Resultado do mês: o elemento que domina o painel e a única superfície com caixa e gravura.
 * Resultado = receitas registradas − despesas registradas do mês. Nada mais entra na conta.
 * Cada número traz uma comparação curta com o mês anterior (ou o mesmo trecho dele, se o mês
 * atual ainda está em curso).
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
  const previousMonth = addMonthsToYearMonth(month, -1);
  const { window, current, previous } = comparison;
  const spoken = window.partial
    ? `o mesmo período de ${formatYearMonth(previousMonth)}`
    : formatYearMonth(previousMonth);
  const short = window.partial
    ? `1–${window.untilDay} ${formatYearMonth(previousMonth, "short")}`
    : formatYearMonth(previousMonth, "short");

  return (
    <section
      aria-labelledby="resultado-titulo"
      className="relative isolate overflow-hidden rounded-xl border bg-note px-6 pt-7 pb-6 sm:px-10 sm:pt-10 sm:pb-8"
    >
      {/* Na borda direita, longe do número: gravura de fundo, não ornamento. */}
      <Guilloche className="absolute top-1/2 -right-52 -z-10 size-[22rem] -translate-y-1/2 sm:-right-44 sm:size-[28rem]" />
      <h2 id="resultado-titulo" className="text-sm font-medium text-muted-foreground">
        Resultado do mês
      </h2>
      {/* A única animação automática do app: uma entrada, uma vez. */}
      <div className="mt-4 animate-enter">
        <Money value={summary.result} tone="result" size="display" className="block" />
      </div>
      <p className="mt-3">
        <Trend
          current={current.result}
          previous={previous.result}
          goodWhen="up"
          comparisonLabel={spoken}
          shortLabel={short}
        />
      </p>

      <dl className="mt-10 grid max-w-xl grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-2">
        <div className="grid gap-1 border-t border-foreground/10 pt-3">
          <dt className="text-sm text-muted-foreground">Receitas do mês</dt>
          <dd className="grid gap-0.5">
            <Money value={summary.income} size="lg" />
            <Trend
              current={current.income}
              previous={previous.income}
              goodWhen="up"
              comparisonLabel={spoken}
              shortLabel={short}
            />
          </dd>
        </div>
        <div className="grid gap-1 border-t border-foreground/10 pt-3">
          <dt className="text-sm text-muted-foreground">Despesas do mês</dt>
          <dd className="grid gap-0.5">
            <Money value={summary.expense} size="lg" />
            <Trend
              current={current.expense}
              previous={previous.expense}
              goodWhen="down"
              comparisonLabel={spoken}
              shortLabel={short}
            />
          </dd>
        </div>
      </dl>
    </section>
  );
}
