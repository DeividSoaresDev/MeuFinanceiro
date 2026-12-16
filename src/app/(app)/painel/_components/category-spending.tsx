import Link from "next/link";

import type { Category } from "@/modules/categories";
import { monthTransactionsHref, type CategoryTotal } from "@/modules/transactions";
import type { YearMonth } from "@/shared/lib/dates";
import { type Cents, sum } from "@/shared/lib/money";
import { EmptyState } from "@/shared/ui/empty-state";
import { Money } from "@/shared/ui/money";

const VISIBLE = 6;

/**
 * Gastos por categoria no mês, do maior para o menor: nome, valor, percentual e um fio de 2 px
 * com a fatia de cada categoria no total de despesas. Um tom só: aqui nada exige atenção.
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
        title="Lance sua primeira despesa"
        description="Os gastos do mês aparecem aqui, agrupados por categoria."
      />
    );
  }

  const byId = new Map(categories.map((c) => [c.id, c]));
  const visible = totals.slice(0, VISIBLE);
  const rest = totals.slice(VISIBLE);
  const restTotal: Cents = sum(rest.map((t) => t.total));

  return (
    <div className="grid gap-2">
      <ul className="grid">
        {visible.map((item) => {
          const name = byId.get(item.categoryId)?.name ?? "Categoria";
          return (
            <li key={item.categoryId}>
              <Link
                href={monthTransactionsHref(month, {
                  kind: "expense",
                  categoryId: item.categoryId,
                })}
                className="group grid min-h-11 content-center gap-2 rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-baseline gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate group-hover:underline group-hover:underline-offset-4">
                    {name}
                  </span>
                  <Money value={item.total} size="sm" className="font-medium" />
                  <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                    {item.share}%
                  </span>
                </span>
                <span aria-hidden className="h-0.5 bg-border">
                  <span
                    className="block h-full bg-foreground/55"
                    style={{ width: `${Math.max(1, item.share)}%` }}
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {rest.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Mais {rest.length} {rest.length === 1 ? "categoria" : "categorias"}:{" "}
          <Money value={restTotal} size="sm" className="text-foreground" />
        </p>
      )}
    </div>
  );
}
