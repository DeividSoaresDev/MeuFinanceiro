import Link from "next/link";

import type { Category } from "@/modules/categories";
import type { IsoDate } from "@/shared/lib/dates";
import { buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";

import { groupByDate, type Transaction } from "../domain/transaction";

import { TransactionRow, dayLabel } from "./transaction-list";

/** Últimas movimentações (painel): agrupadas por dia, cada uma abre a edição. */
export function RecentTransactions({
  items,
  categories,
  today,
}: {
  items: readonly Transaction[];
  categories: readonly Category[];
  today: IsoDate;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Lance sua primeira receita ou despesa"
        description="O painel se monta a partir do que você lançar."
        action={
          <Link href="/movimentacoes/nova" className={buttonVariants({ className: "h-11 px-4" })}>
            Lançar
          </Link>
        }
      />
    );
  }

  const byId = new Map(categories.map((c) => [c.id, c]));
  return (
    <div className="grid gap-4">
      {groupByDate(items).map((group) => (
        <section
          key={group.date}
          aria-labelledby={`recente-${group.date}`}
          className="grid gap-1.5"
        >
          <h4 id={`recente-${group.date}`} className="text-xs font-medium text-muted-foreground">
            {dayLabel(group.date, today)}
          </h4>
          {/* Sem caixa: só réguas entre as linhas (no painel, a única caixa é o Resultado). */}
          <ul className="divide-y border-y">
            {group.items.map((item) => (
              <li key={item.id}>
                <TransactionRow item={item} category={byId.get(item.categoryId)} flush />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
