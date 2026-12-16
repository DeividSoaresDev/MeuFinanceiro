"use client";

import dynamic from "next/dynamic";

import type { Cents } from "@/shared/lib/money";

import { Skeleton } from "../skeleton";
import { type ChartSeries, ChartDataTable } from "./chart-parts";

export type GroupedBarRow = {
  /** Rótulo curto do eixo, ex.: "dez.". */
  label: string;
  /** Rótulo completo para tooltip e tabela, ex.: "Dezembro de 2026 (até dia 9)". */
  fullLabel: string;
  values: Readonly<Record<string, Cents>>;
};

/** Linha fina sobre as barras (ex.: resultado do mês), rotulada no próprio desenho. */
export type ChartLine = { key: string; label: string };

// Recharts sob demanda e só no navegador: mede o contêiner e cria IDs com Math.random() (não dá
// para pré-renderizar), e é o maior pacote do app. O esqueleto reserva o mesmo espaço.
const GroupedBarPlot = dynamic(() => import("./grouped-bar-plot").then((m) => m.GroupedBarPlot), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-sm" />,
});

/**
 * Barras agrupadas por período (ex.: receitas × despesas por mês), em estilo editorial: sem
 * grade, sem eixo de valores, sem legenda separada. O período em destaque (o último, por padrão)
 * fica em cor cheia e com rótulos diretos; os outros ficam atenuados. As séries são nomeadas no
 * título da seção (ver `SeriesKey`); a tabela de dados traz todos os valores.
 */
export function GroupedBarChart({
  rows,
  series,
  line,
  highlight,
  description,
  height = 260,
}: {
  rows: readonly GroupedBarRow[];
  series: readonly ChartSeries[];
  line?: ChartLine;
  /** Rótulo curto do período em destaque. Padrão: o último. */
  highlight?: string;
  /** Resumo do que o gráfico mostra, lido por leitores de tela. */
  description: string;
  height?: number;
}) {
  const highlighted = highlight ?? rows[rows.length - 1]?.label;
  return (
    <div className="grid gap-4">
      <div role="img" aria-label={description} style={{ height }}>
        <GroupedBarPlot
          rows={rows}
          series={series}
          line={line}
          highlight={highlighted}
          height={height}
        />
      </div>
      <ChartDataTable
        caption={description}
        columns={line ? [...series, line] : series}
        rows={rows.map((r) => ({ label: r.fullLabel, values: r.values }))}
      />
    </div>
  );
}
