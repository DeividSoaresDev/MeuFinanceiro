"use client";

import dynamic from "next/dynamic";

import type { Cents } from "@/shared/lib/money";

import { Skeleton } from "../skeleton";
import { type ChartSeries, ChartDataTable, ChartLegend } from "./chart-parts";

export type GroupedBarRow = {
  /** Rótulo curto do eixo, ex.: "dez.". */
  label: string;
  /** Rótulo completo para tooltip e tabela, ex.: "Dezembro de 2026 (até dia 9)". */
  fullLabel: string;
  values: Readonly<Record<string, Cents>>;
};

// Recharts sob demanda e só no navegador: mede o contêiner e cria IDs com Math.random() (não dá
// para pré-renderizar), e é o maior pacote do app. O esqueleto reserva o mesmo espaço.
const GroupedBarPlot = dynamic(() => import("./grouped-bar-plot").then((m) => m.GroupedBarPlot), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-lg" />,
});

/**
 * Barras agrupadas por período (ex.: receitas × despesas por mês).
 * Barras finas, topo arredondado (4px) apoiado na linha de base, 2px de respiro entre barras,
 * grade horizontal recessiva, legenda e tabela de dados.
 */
export function GroupedBarChart({
  rows,
  series,
  description,
  height = 240,
}: {
  rows: readonly GroupedBarRow[];
  series: readonly ChartSeries[];
  /** Resumo do que o gráfico mostra, lido por leitores de tela. */
  description: string;
  height?: number;
}) {
  return (
    <div className="grid gap-4">
      <ChartLegend series={series} />
      <div role="img" aria-label={description} style={{ height }}>
        <GroupedBarPlot rows={rows} series={series} height={height} />
      </div>
      <ChartDataTable
        caption={description}
        columns={series}
        rows={rows.map((r) => ({ label: r.fullLabel, values: r.values }))}
      />
    </div>
  );
}
