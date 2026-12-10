"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { Cents } from "@/shared/lib/money";

import { ClientOnly } from "../client-only";
import { Skeleton } from "../skeleton";
import {
  type ChartSeries,
  ChartDataTable,
  ChartLegend,
  ChartTooltipCard,
  moneyTick,
} from "./chart-parts";

export type GroupedBarRow = {
  /** Rótulo curto do eixo, ex.: "dez.". */
  label: string;
  /** Rótulo completo para tooltip e tabela, ex.: "Dezembro de 2026 (até dia 9)". */
  fullLabel: string;
  values: Readonly<Record<string, Cents>>;
};

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };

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
  const data = rows.map((row) => ({ label: row.label, ...row.values }));

  return (
    <div className="grid gap-4">
      <ChartLegend series={series} />
      <div role="img" aria-label={description} style={{ height }}>
        <ClientOnly fallback={<Skeleton className="size-full rounded-lg" />}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 560, height }}>
            <BarChart
              data={data}
              barGap={2}
              barCategoryGap="28%"
              margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
            >
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                tick={AXIS_TICK}
                tickMargin={8}
              />
              <YAxis
                width={72}
                tickLine={false}
                axisLine={false}
                tick={AXIS_TICK}
                tickFormatter={moneyTick}
                tickCount={4}
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.6 }}
                isAnimationActive={false}
                content={({ active, label }) => {
                  const row = active ? rows.find((r) => r.label === label) : undefined;
                  if (!row) return null;
                  return (
                    <ChartTooltipCard
                      title={row.fullLabel}
                      rows={series.flatMap((s) => {
                        const value = row.values[s.key];
                        return value === undefined
                          ? []
                          : [{ key: s.key, label: s.label, color: s.color, value }];
                      })}
                    />
                  );
                }}
              />
              {series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ClientOnly>
      </div>
      <ChartDataTable
        caption={description}
        columns={series}
        rows={rows.map((r) => ({ label: r.fullLabel, values: r.values }))}
      />
    </div>
  );
}
