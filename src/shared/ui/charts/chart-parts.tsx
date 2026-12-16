import { cn } from "cn";

import { type Cents, formatMoney, formatMoneyCompact, isCents } from "@/shared/lib/money";

import { Money } from "../money";
import { ScrollableTable } from "../scrollable-table";

/**
 * Peças comuns dos gráficos. Regras (ver identidade visual):
 * - sem grade e sem legenda separada: as séries são nomeadas no título (`SeriesKey`) ou com
 *   rótulos diretos no desenho;
 * - textos usam as tintas de texto, nunca a cor da série; a cor fica só na amostra ao lado;
 * - todo gráfico oferece os mesmos dados em tabela (acessibilidade e conferência).
 */

export type ChartSeries = {
  key: string;
  label: string;
  /** Token de cor, ex.: "var(--chart-1)". */
  color: string;
  /** Sinal dos rótulos diretos (cor nunca é o único sinal): "+" receitas, "−" despesas. */
  sign?: "+" | "−";
};

/** Rótulo do eixo de valores: compacto ("R$ 8,5 mil"); vazio se o tick não for centavo inteiro. */
export function moneyTick(value: unknown): string {
  return isCents(value) ? formatMoneyCompact(value) : "";
}

/** Amostra da cor de uma série, para nomear as séries no próprio título da seção. */
export function SeriesKey({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("mr-1.5 inline-block size-2.5 rounded-[2px] align-[0.05em]", className)}
      style={{ background: color }}
    />
  );
}

export function ChartTooltipCard({
  title,
  rows,
  total,
}: {
  title: string;
  rows: readonly { key: string; label: string; color?: string; value: Cents }[];
  /** Linha de fechamento, separada por um fio (ex.: resultado = receitas − despesas). */
  total?: { label: string; value: Cents };
}) {
  return (
    <div className="min-w-48 rounded-md border bg-popover px-3 py-2.5 text-popover-foreground shadow-sm">
      <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="grid gap-1 tabular-nums">
        {rows.map((row) => (
          <li key={row.key} className="flex items-baseline justify-between gap-6 text-sm">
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
            <Money value={row.value} size="sm" />
          </li>
        ))}
      </ul>
      {total && (
        <p className="mt-2 flex items-baseline justify-between gap-6 border-t pt-2 text-sm tabular-nums">
          <span>{total.label}</span>
          <Money value={total.value} tone="result" size="sm" className="font-medium" />
        </p>
      )}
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
      <ScrollableTable label={caption} className="mt-3">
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
      </ScrollableTable>
    </details>
  );
}
