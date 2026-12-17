"use client";

// Desenho das barras agrupadas (Recharts). Fica separado de GroupedBarChart para ser carregado
// sob demanda (next/dynamic): o Recharts é o maior pacote do app e não precisa atrasar a página.
import {
  Bar,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMoneyCompact } from "@/shared/lib/money";

import { type ChartSeries, ChartTooltipCard } from "./chart-parts";
import type { ChartLine, GroupedBarRow } from "./grouped-bar-chart";

const BAR_GAP = 3;
// Além da barra de despesas mais larga possível (maxBarSize 30), para nunca encostar nela.
const LINE_LABEL_OFFSET = 38;
const DIMMED = 0.28;
const LABEL_FONT = { fontSize: 12, fontFamily: "var(--font-sans)" } as const;

type LabelProps = {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  index?: number;
};

const num = (v: number | string | undefined) => Number(v ?? 0);

export function GroupedBarPlot({
  rows,
  series,
  line,
  highlight,
  height,
}: {
  rows: readonly GroupedBarRow[];
  series: readonly ChartSeries[];
  line?: ChartLine;
  highlight?: string;
  height: number;
}) {
  const data = rows.map((row) => ({ label: row.label, ...row.values }));
  const hi = rows.findIndex((r) => r.label === highlight);
  const hiRow = rows[hi];

  // Rótulo direto do período em destaque: um bloco só, centrado no grupo e apoiado na barra mais
  // alta, com o sinal de cada série (+ receitas, − despesas), como nas movimentações.
  const tallest = hiRow
    ? series.reduce((a, b) => ((hiRow.values[b.key] ?? 0) > (hiRow.values[a.key] ?? 0) ? b : a))
    : undefined;
  const hiLines = hiRow
    ? series.flatMap((s) => {
        const value = hiRow.values[s.key];
        if (value === undefined) return [];
        const sign = value === 0 ? "" : (s.sign ?? "");
        return [{ key: s.key, text: `${sign}${formatMoneyCompact(value)}` }];
      })
    : [];

  const groupLabel = (seriesIndex: number) =>
    function GroupLabel(props: LabelProps) {
      if (props.index !== hi || series[seriesIndex]?.key !== tallest?.key) return null;
      const x = num(props.x);
      const w = num(props.width);
      // Centro do grupo: depois da barra se ela é a primeira, antes se é a segunda.
      const cx = seriesIndex === 0 ? x + w + BAR_GAP / 2 : x - BAR_GAP / 2;
      const top = num(props.y) - 8 - (hiLines.length - 1) * 16;
      return (
        <text x={cx} y={top} textAnchor="middle" fill="var(--foreground)" {...LABEL_FONT}>
          {hiLines.map((l, i) => (
            <tspan key={l.key} x={cx} dy={i === 0 ? 0 : 16} fontWeight={500}>
              {l.text}
            </tspan>
          ))}
        </text>
      );
    };

  // Rótulo direto da linha: à direita do último ponto, no respiro depois das barras.
  function LineLabel(props: LabelProps) {
    if (props.index !== data.length - 1 || !line) return null;
    return (
      <text
        x={num(props.x) + LINE_LABEL_OFFSET}
        y={num(props.y) + 4}
        textAnchor="start"
        fill="var(--muted-foreground)"
        {...LABEL_FONT}
      >
        {line.label}
      </text>
    );
  }

  function MonthTick(props: {
    x?: number | string;
    y?: number | string;
    payload?: { value?: string };
  }) {
    const label = props.payload?.value ?? "";
    const active = label === highlight;
    return (
      <text
        x={num(props.x)}
        y={num(props.y)}
        dy={12}
        textAnchor="middle"
        fill={active ? "var(--foreground)" : "var(--muted-foreground)"}
        fontWeight={active ? 600 : 400}
        {...LABEL_FONT}
      >
        {label}
      </text>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 720, height }}>
      <ComposedChart
        data={data}
        barGap={BAR_GAP}
        barCategoryGap="32%"
        margin={{ top: 44, right: line ? 100 : 12, bottom: 0, left: 12 }}
      >
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={MonthTick} height={28} />
        <YAxis hide domain={[(min: number) => Math.min(0, min), "auto"]} />
        <ReferenceLine y={0} stroke="var(--border)" ifOverflow="extendDomain" />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.7 }}
          isAnimationActive={false}
          content={({ active, label }) => {
            const row = active ? rows.find((r) => r.label === label) : undefined;
            if (!row) return null;
            const items = series.flatMap((s) => {
              const value = row.values[s.key];
              return value === undefined
                ? []
                : [{ key: s.key, label: s.label, color: s.color, value }];
            });
            const lineValue = line ? row.values[line.key] : undefined;
            return (
              <ChartTooltipCard
                title={row.fullLabel}
                rows={items}
                total={
                  line && lineValue !== undefined
                    ? { label: line.label, value: lineValue }
                    : undefined
                }
              />
            );
          }}
        />
        {series.map((s, si) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            radius={[2, 2, 0, 0]}
            maxBarSize={30}
            isAnimationActive={false}
          >
            {data.map((d, i) => (
              <Cell key={d.label} fillOpacity={i === hi ? 1 : DIMMED} />
            ))}
            <LabelList dataKey={s.key} content={groupLabel(si)} />
          </Bar>
        ))}
        {line && (
          <Line
            dataKey={line.key}
            name={line.label}
            type="linear"
            stroke="var(--foreground)"
            strokeOpacity={0.7}
            strokeWidth={1}
            dot={{ r: 2, fill: "var(--foreground)", strokeWidth: 0 }}
            activeDot={{ r: 3, fill: "var(--foreground)", stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          >
            <LabelList dataKey={line.key} content={LineLabel} />
          </Line>
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
