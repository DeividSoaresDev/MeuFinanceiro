import Link from "next/link";
import { cn } from "cn";

import type { Category } from "@/modules/categories";
import { addDays, formatCalendarDate, type IsoDate } from "@/shared/lib/dates";
import { negate } from "@/shared/lib/money";
import { buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { Money } from "@/shared/ui/money";

import type { TransactionList as TransactionListData } from "../application/queries";
import { MAX_LIMIT, PAGE_SIZE, hasExtraFilters, transactionsHref } from "../domain/filters";
import { TRANSACTION_KIND_LABEL, groupByDate, type Transaction } from "../domain/transaction";

import { TransactionFiltersBar } from "./transaction-filters";

export function dayLabel(date: IsoDate, today: IsoDate): string {
  if (date === today) return "Hoje";
  if (date === addDays(today, -1)) return "Ontem";
  const text = formatCalendarDate(date, { weekday: "long", day: "numeric", month: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Lista de movimentações com filtros, totais do período e "mostrar mais". */
export function TransactionList({
  data,
  categories,
  today,
}: {
  data: TransactionListData;
  categories: readonly Category[];
  today: IsoDate;
}) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const { filters, items, hasMore, totals, result } = data;
  const filtered = hasExtraFilters(filters);

  return (
    <div className="grid gap-6">
      <TransactionFiltersBar filters={filters} categories={categories} />

      <section
        aria-label={filtered ? "Totais com os filtros aplicados" : "Totais do período"}
        className="grid grid-cols-3 gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/10 sm:gap-4 sm:p-4"
      >
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Receitas</span>
          <Money value={totals.income.total} size="sm" />
        </div>
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Despesas</span>
          <Money value={totals.expense.total} size="sm" />
        </div>
        <div className="grid gap-0.5">
          <span className="text-xs text-muted-foreground">Resultado</span>
          <Money value={result} tone="result" size="sm" className="font-semibold" />
        </div>
        <p className="col-span-3 text-xs text-muted-foreground">
          Resultado = receitas registradas − despesas registradas
          {filtered ? ", considerando só os filtros aplicados." : " no período."}
        </p>
      </section>

      {items.length === 0 ? (
        <EmptyState
          title={filtered ? "Nada encontrado com esses filtros" : "Nenhuma movimentação no período"}
          description={
            filtered
              ? "Tente outra busca, tipo ou categoria."
              : "Lance uma receita ou despesa para começar."
          }
          action={
            <Link href="/movimentacoes/nova" className={buttonVariants({ className: "h-11 px-4" })}>
              Lançar
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5">
          {groupByDate(items).map((group) => (
            <section key={group.date} aria-labelledby={`dia-${group.date}`} className="grid gap-2">
              <h3 id={`dia-${group.date}`} className="text-sm font-medium text-muted-foreground">
                {dayLabel(group.date, today)}
              </h3>
              <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <TransactionRow item={item} category={byId.get(item.categoryId)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {hasMore && filters.limit < MAX_LIMIT && (
            <Link
              href={transactionsHref({ ...filters, limit: filters.limit + PAGE_SIZE })}
              scroll={false}
              className={buttonVariants({
                variant: "outline",
                className: "h-11 justify-self-center px-6",
              })}
            >
              Mostrar mais
            </Link>
          )}
          {hasMore && filters.limit >= MAX_LIMIT && (
            <p className="text-center text-sm text-muted-foreground">
              Mostrando as {MAX_LIMIT} mais recentes. Use os filtros para refinar.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Uma movimentação: descrição, categoria e valor com sinal. Sem ícone de categoria nem seta: o
 * nome da categoria já está escrito, e a linha inteira é o link.
 * `flush`: sem recuo lateral, para listas sem caixa (painel), alinhadas aos títulos.
 */
export function TransactionRow({
  item,
  category,
  flush = false,
}: {
  item: Transaction;
  category?: Category;
  flush?: boolean;
}) {
  const categoryName = category?.name ?? "Categoria";
  const title = item.description ?? categoryName;
  const kindLabel = TRANSACTION_KIND_LABEL[item.kind];
  return (
    <Link
      href={`/movimentacoes/${item.id}`}
      className={cn(
        "group flex min-h-14 items-center gap-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        flush ? "rounded-sm" : "px-4 hover:bg-muted/50",
      )}
    >
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-sm font-medium group-hover:underline group-hover:underline-offset-4">
          {title}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          <span className="sr-only">{kindLabel}, </span>
          {categoryName}
          {category?.archived ? " (arquivada)" : ""}
        </span>
      </span>
      <Money value={item.kind === "income" ? item.amount : negate(item.amount)} tone="flow" />
    </Link>
  );
}
