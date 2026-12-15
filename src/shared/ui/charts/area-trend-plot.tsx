"use client";

// Desenho do gráfico de área (Recharts). Fica separado de AreaTrendChart para ser carregado sob
// demanda (next/dynamic): o Recharts é o maior pacote do app e não precisa atrasar a página.
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltipCard, moneyTick } from "./chart-parts";
import type { TrendPoint } from "./area-trend-chart";

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };

export function AreaTrendPlot({
  points,
  seriesLabel,
  color,
  height,
}: {
  points: readonly TrendPoint[];
  seriesLabel: string;
  color: string;
  height: number;
}) {
  const data = points.map((p) => ({ label: p.label, value: p.value }));
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 560, height }}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
          tick={AXIS_TICK}
          tickMargin={8}
          interval="preserveStartEnd"
          minTickGap={12}
        />
        <YAxis
          width={72}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickFormatter={moneyTick}
          tickCount={4}
          domain={[0, "auto"]}
        />
        <Tooltip
          cursor={{
            stroke: "var(--muted-foreground)",
            strokeWidth: 1,
            strokeDasharray: "3 3",
          }}
          isAnimationActive={false}
          content={({ active, label }) => {
            const point = active ? points.find((p) => p.label === label) : undefined;
            if (!point) return null;
            return (
              <ChartTooltipCard
                title={point.fullLabel}
                rows={[{ key: "value", label: seriesLabel, color, value: point.value }]}
              />
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="value"
          name={seriesLabel}
          stroke={color}
          strokeWidth={2}
          fill={color}
          fillOpacity={0.08}
          activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2, fill: color }}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
