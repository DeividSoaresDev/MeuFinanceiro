import { cn } from "cn";

import { type Cents, formatMoney, formatMoneyCompact, isCents } from "@/shared/lib/money";

import { Money } from "../money";

/**
 * Peças comuns dos gráficos. Regras (ver identidade visual):
 * - textos usam as tintas de texto, nunca a cor da série; a cor fica só na amostra ao lado;
 * - legenda em HTML acima do gráfico quando há 2+ séries;
 * - todo gráfico oferece os mesmos dados em tabela (acessibilidade e conferência).
 */

export type ChartSeries = {
  key: string;
  label: string;
  /** Token de cor, ex.: "var(--chart-1)". */
  color: string;
};

/** Rótulo do eixo de valores: compacto ("R$ 8,5 mil"); vazio se o tick não for centavo inteiro. */
export function moneyTick(value: unknown): string {
  return isCents(value) ? formatMoneyCompact(value) : "";
}

export function ChartLegend({ series }: { series: readonly ChartSeries[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export function ChartTooltipCard({
  title,
  rows,
}: {
  title: string;
  rows: readonly { key: string; label: string; color?: string; value: Cents }[];
}) {
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2.5 text-popover-foreground shadow-[0_8px_24px_-12px_rgb(15_22_34/0.35)]">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="grid gap-1">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-4 text-sm">
            <span className="flex items-center gap-1.5">
              {row.color && (
                <span
                  aria-hidden
                  className="size-2 rounded-[2px]"
                  style={{ background: row.color }}
                />
              )}
              {row.label}
            </span>
            <Money value={row.value} size="sm" className="font-medium" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Os dados do gráfico em tabela, recolhidos por padrão. */
export function ChartDataTable({
  caption,
  columns,
  rows,
  className,
}: {
  caption: string;
  columns: readonly { key: string; label: string }[];
  rows: readonly { label: string; values: Readonly<Record<string, Cents>> }[];
  className?: string;
}) {
  return (
    <details className={cn("group text-sm", className)}>
      <summary className="inline-flex cursor-pointer items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <span className="group-open:hidden">Ver dados em tabela</span>
        <span className="hidden group-open:inline">Ocultar tabela</span>
      </summary>
      {/* relative: textos sr-only (absolutos) ficam presos ao quadro rolável, não à página. */}
      <div className="relative mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 pr-4 font-medium">
                Período
              </th>
              {columns.map((c) => (
                <th key={c.key} scope="col" className="py-2 pl-4 text-right font-medium">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b last:border-0">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  {row.label}
                </th>
                {columns.map((c) => {
                  const value = row.values[c.key];
                  return (
                    <td key={c.key} className="py-2 pl-4 text-right">
                      {value === undefined ? "—" : formatMoney(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
