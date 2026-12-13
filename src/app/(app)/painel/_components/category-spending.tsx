import { PieChart } from "lucide-react";
import Link from "next/link";

import { CategoryIcon, type Category } from "@/modules/categories";
import { monthTransactionsHref, type CategoryTotal } from "@/modules/transactions";
import type { YearMonth } from "@/shared/lib/dates";
import { type Cents, ZERO_CENTS, percentOf, sum } from "@/shared/lib/money";
import { EmptyState } from "@/shared/ui/empty-state";
import { Money } from "@/shared/ui/money";

const VISIBLE = 6;

/**
 * Gastos por categoria no mês, do maior para o menor. A barra mostra a fatia de cada categoria
 * no total de despesas; o percentual também aparece em texto (cor nunca é o único sinal).
 */
export function CategorySpending({
  month,
  totals,
  categories,
}: {
  month: YearMonth;
  totals: readonly CategoryTotal[];
  categories: readonly Category[];
}) {
  if (totals.length === 0) {
    return (
      <EmptyState
        icon={PieChart}
        title="Nenhuma despesa neste mês"
        description="Quando você registrar despesas, elas aparecem aqui agrupadas por categoria."
      />
    );
  }

  const byId = new Map(categories.map((c) => [c.id, c]));
  const visible = totals.slice(0, VISIBLE);
  const rest = totals.slice(VISIBLE);
  const restTotal: Cents = sum(rest.map((t) => t.total));
  const largest = visible[0]?.total ?? ZERO_CENTS;

  return (
    <div className="grid gap-3">
      <ul className="grid gap-1">
        {visible.map((item) => {
          const category = byId.get(item.categoryId);
          const name = category?.name ?? "Categoria";
          const width = largest > 0 ? Math.max(2, percentOf(item.total, largest)) : 0;
          return (
            <li key={item.categoryId}>
              <Link
                href={monthTransactionsHref(month, {
                  kind: "expense",
                  categoryId: item.categoryId,
                })}
                className="grid gap-1.5 rounded-lg px-2 py-2 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-3">
                  <CategoryIcon icon={category?.icon ?? "other"} className="size-8" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{item.share}%</span>
                  <Money value={item.total} size="sm" className="font-medium" />
                </span>
                <span aria-hidden className="ml-11 h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-chart-1"
                    style={{ width: `${width}%` }}
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {rest.length > 0 && (
        <p className="px-2 text-sm text-muted-foreground">
          Mais {rest.length} {rest.length === 1 ? "categoria" : "categorias"}:{" "}
          <Money value={restTotal} size="sm" className="text-foreground" />
        </p>
      )}
    </div>
  );
}
