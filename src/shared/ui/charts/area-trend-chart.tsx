"use client";

import dynamic from "next/dynamic";

import type { Cents } from "@/shared/lib/money";

import { Skeleton } from "../skeleton";
import { ChartDataTable } from "./chart-parts";

export type TrendPoint = {
  label: string;
  fullLabel: string;
  value: Cents;
};

// Recharts sob demanda e só no navegador: mede o contêiner e cria IDs com Math.random() (não dá
// para pré-renderizar), e é o maior pacote do app. O esqueleto reserva o mesmo espaço.
const AreaTrendPlot = dynamic(() => import("./area-trend-plot").then((m) => m.AreaTrendPlot), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-lg" />,
});

/**
 * Evolução de um valor no tempo (ex.: despesas mês a mês). Uma série: sem legenda; o título do card a
 * nomeia. A área parte do zero — truncar o eixo exageraria a variação. Linha de 2px,
 * preenchimento plano e discreto, mira vertical no hover.
 */
export function AreaTrendChart({
  points,
  seriesLabel,
  description,
  color = "var(--chart-1)",
  height = 240,
}: {
  points: readonly TrendPoint[];
  seriesLabel: string;
  description: string;
  color?: string;
  height?: number;
}) {
  return (
    <div className="grid gap-4">
      <div role="img" aria-label={description} style={{ height }}>
        <AreaTrendPlot points={points} seriesLabel={seriesLabel} color={color} height={height} />
      </div>
      <ChartDataTable
        caption={description}
        columns={[{ key: "value", label: seriesLabel }]}
        rows={points.map((p) => ({ label: p.fullLabel, values: { value: p.value } }))}
      />
    </div>
  );
}
