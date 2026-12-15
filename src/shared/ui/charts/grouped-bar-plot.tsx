"use client";

// Desenho das barras agrupadas (Recharts). Fica separado de GroupedBarChart para ser carregado
// sob demanda (next/dynamic): o Recharts é o maior pacote do app e não precisa atrasar a página.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { type ChartSeries, ChartTooltipCard, moneyTick } from "./chart-parts";
import type { GroupedBarRow } from "./grouped-bar-chart";

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };

export function GroupedBarPlot({
  rows,
  series,
  height,
}: {
  rows: readonly GroupedBarRow[];
  series: readonly ChartSeries[];
  height: number;
}) {
  const data = rows.map((row) => ({ label: row.label, ...row.values }));
  return (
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
  );
}
