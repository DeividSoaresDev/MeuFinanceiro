"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { Cents } from "@/shared/lib/money";

import { ClientOnly } from "../client-only";
import { Skeleton } from "../skeleton";
import { ChartDataTable, ChartTooltipCard, moneyTick } from "./chart-parts";

export type TrendPoint = {
  label: string;
  fullLabel: string;
  value: Cents;
};

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };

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
  const data = points.map((p) => ({ label: p.label, value: p.value }));

  return (
    <div className="grid gap-4">
      <div role="img" aria-label={description} style={{ height }}>
        <ClientOnly fallback={<Skeleton className="size-full rounded-lg" />}>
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
        </ClientOnly>
      </div>
      <ChartDataTable
        caption={description}
        columns={[{ key: "value", label: seriesLabel }]}
        rows={points.map((p) => ({ label: p.fullLabel, values: { value: p.value } }))}
      />
    </div>
  );
}
