import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "cn";

import type { Category } from "@/modules/categories";
import {
  change,
  compareMonths,
  monthlySummary,
  totalsByCategory,
  type Change,
  type MonthlyCategoryTotal,
} from "@/modules/transactions";
import { formatYearMonth, type YearMonth } from "@/shared/lib/dates";
import { ZERO_CENTS } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { Money } from "@/shared/ui/money";

import { FIELD } from "./history-controls";
import type { HistoryParams } from "./history-params";

const CATEGORY_ROWS = 6;

/** Diferença entre dois meses: valor com sinal e percentual, com ícone e texto (não só cor). */
function Difference({ value, goodWhen }: { value: Change; goodWhen: "up" | "down" | null }) {
  const direction = value.difference > 0 ? "up" : value.difference < 0 ? "down" : "flat";
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;
  const tone =
    direction === "flat" || goodWhen === null
      ? "text-muted-foreground"
      : direction === goodWhen
        ? "text-positive"
        : "text-negative";
  return (
    <span className="inline-flex items-center justify-end gap-1">
      <Icon className={cn("size-3.5 shrink-0", tone)} aria-hidden />
      <Money value={value.difference} size="sm" />
      {value.percent !== null && (
        <span className="text-xs text-muted-foreground tabular-nums">
          ({value.percent > 0 ? "+" : ""}
          {value.percent}%)
        </span>
      )}
    </span>
  );
}

export function MonthComparisonSection({
  params,
  currentMonth,
  rowsA,
  rowsB,
  categories,
}: {
  params: HistoryParams;
  currentMonth: YearMonth;
  rowsA: readonly MonthlyCategoryTotal[];
  rowsB: readonly MonthlyCategoryTotal[];
  categories: readonly Category[];
}) {
  const a = monthlySummary(rowsA, params.compareA);
  const b = monthlySummary(rowsB, params.compareB);
  const comparison = compareMonths(a, b);
  const labelA = formatYearMonth(params.compareA, "shortYear");
  const labelB = formatYearMonth(params.compareB, "shortYear");

  // Categorias de despesa com gasto em qualquer dos dois meses, pelo maior gasto em A.
  const totalsA = new Map(totalsByCategory(rowsA, "expense").map((t) => [t.categoryId, t.total]));
  const totalsB = new Map(totalsByCategory(rowsB, "expense").map((t) => [t.categoryId, t.total]));
  const ids = [...new Set([...totalsA.keys(), ...totalsB.keys()])]
    .map((id) => ({
      id,
      value: change(totalsA.get(id) ?? ZERO_CENTS, totalsB.get(id) ?? ZERO_CENTS),
    }))
    .sort(
      (x, y) =>
        Math.abs(y.value.difference) - Math.abs(x.value.difference) || x.id.localeCompare(y.id),
    );
  const byId = new Map(categories.map((c) => [c.id, c]));

  return (
    // grid-cols-1 (minmax(0, 1fr)): a tabela abaixo rola dentro do quadro, não a página.
    <div className="grid grid-cols-1 gap-5">
      <form
        method="get"
        action="/historico"
        aria-label="Escolher meses para comparar"
        className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        {/* Mantém os filtros do resto da página. */}
        {params.end !== currentMonth && <input type="hidden" name="ate" value={params.end} />}
        {params.length !== 12 && <input type="hidden" name="meses" value={params.length} />}
        {params.categoryId && <input type="hidden" name="categoria" value={params.categoryId} />}
        {/* min-w-0: o campo de mês tem largura mínima própria e esticava a página em 360 px. */}
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="comparar-a">Mês</Label>
          <input
            id="comparar-a"
            name="a"
            type="month"
            min="2000-01"
            max={currentMonth}
            defaultValue={params.compareA}
            className={FIELD}
          />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="comparar-b">Comparar com</Label>
          <input
            id="comparar-b"
            name="b"
            type="month"
            min="2000-01"
            max={currentMonth}
            defaultValue={params.compareB}
            className={FIELD}
          />
        </div>
        <Button type="submit" variant="outline" className="col-span-2 h-11 sm:col-span-1 sm:h-10">
          Comparar
        </Button>
      </form>

      {/* relative: os textos sr-only (absolutos) da tabela ficam presos ao quadro rolável. */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[30rem] text-sm">
          <caption className="sr-only">
            Comparação entre {formatYearMonth(params.compareA)} e {formatYearMonth(params.compareB)}
          </caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 pr-3 font-medium">
                <span className="sr-only">Item</span>
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                {labelA}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                {labelB}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                Diferença
              </th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Receitas", comparison.income, "up", "neutral"],
                ["Despesas", comparison.expense, "down", "neutral"],
                ["Resultado", comparison.result, "up", "result"],
              ] as const
            ).map(([label, value, goodWhen, tone]) => (
              <tr key={label} className="border-b">
                <th scope="row" className="py-2.5 pr-3 text-left font-medium">
                  {label}
                </th>
                <td className="py-2.5 pl-3 text-right">
                  <Money value={value.current} tone={tone} size="sm" />
                </td>
                <td className="py-2.5 pl-3 text-right">
                  <Money value={value.previous} tone={tone} size="sm" />
                </td>
                <td className="py-2.5 pl-3 text-right">
                  <Difference value={value} goodWhen={goodWhen} />
                </td>
              </tr>
            ))}
            {ids.slice(0, CATEGORY_ROWS).map(({ id, value }) => (
              <tr key={id} className="border-b last:border-0">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-muted-foreground">
                  <span className="sr-only">Despesas em </span>
                  {byId.get(id)?.name ?? "Categoria"}
                </th>
                <td className="py-2 pl-3 text-right">
                  <Money value={value.current} size="sm" />
                </td>
                <td className="py-2 pl-3 text-right">
                  <Money value={value.previous} size="sm" />
                </td>
                <td className="py-2 pl-3 text-right">
                  <Difference value={value} goodWhen="down" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ids.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Linhas abaixo do resultado: despesas por categoria, das que mais mudaram entre os dois
          meses. Percentual sobre {labelB}.
        </p>
      )}
    </div>
  );
}
