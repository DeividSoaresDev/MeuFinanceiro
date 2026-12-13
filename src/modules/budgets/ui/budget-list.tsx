import { History, Tags } from "lucide-react";
import Link from "next/link";

import { CategoryIcon } from "@/modules/categories";
import { monthTransactionsHref } from "@/modules/transactions";
import { formatYearMonth } from "@/shared/lib/dates";
import { formatMoney, formatMoneyInput } from "@/shared/lib/money";
import { buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { Money } from "@/shared/ui/money";
import { UsageMeter } from "@/shared/ui/usage-meter";

import type { BudgetOverview, BudgetOverviewLine } from "../application/queries";

import { BudgetEditor } from "./budget-editor";

/** Limites do mês por categoria de despesa: gasto, restante, percentual e avisos. */
export function BudgetList({ overview }: { overview: BudgetOverview }) {
  if (overview.lines.length === 0) {
    return (
      <EmptyState
        icon={Tags}
        title="Nenhuma categoria de despesa ativa"
        description="Crie ou restaure uma categoria de despesa para definir limites."
        action={
          <Link href="/categorias" className={buttonVariants({ className: "h-10 px-4" })}>
            Ir para Categorias
          </Link>
        }
      />
    );
  }
  return (
    <ul className="grid gap-3">
      {overview.lines.map((line) => (
        <li key={line.categoryId}>
          <BudgetRow line={line} overview={overview} />
        </li>
      ))}
    </ul>
  );
}

function BudgetRow({ line, overview }: { line: BudgetOverviewLine; overview: BudgetOverview }) {
  const { category, status, spent, limit, history } = line;
  const name = category.archived ? `${category.name} (arquivada)` : category.name;
  const spentHref = monthTransactionsHref(overview.month, {
    kind: "expense",
    categoryId: category.id,
  });

  return (
    <article
      aria-label={name}
      className="grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <CategoryIcon icon={category.icon} />
        <div className="grid min-w-0 flex-1 gap-3">
          {limit !== null && status ? (
            <>
              <UsageMeter label={name} used={spent} limit={limit} />
              <p className="text-sm text-muted-foreground">
                {status.level === "over" ? (
                  <>
                    Passou <Money value={status.exceededBy} size="sm" className="text-negative" />{" "}
                    do limite.
                  </>
                ) : (
                  <>
                    Limite restante do orçamento:{" "}
                    <Money value={status.remaining} size="sm" className="text-foreground" />
                  </>
                )}
              </p>
            </>
          ) : (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span className="text-sm font-medium">{name}</span>
              <span className="text-sm text-muted-foreground">
                Sem limite · gasto <Money value={spent} size="sm" className="text-foreground" />
              </span>
            </div>
          )}
          {spent > 0 && (
            <Link
              href={spentHref}
              className="justify-self-start rounded-sm text-xs text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              Ver despesas de {category.name} em {formatYearMonth(overview.month)}
            </Link>
          )}
        </div>
      </div>

      {overview.editable && !category.archived && (
        <BudgetEditor
          categoryId={category.id}
          categoryName={category.name}
          currentLimitText={limit === null ? null : formatMoneyInput(limit)}
        />
      )}

      {history.length > 0 && (
        <details className="group text-sm">
          <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-xs text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <History className="size-3.5" aria-hidden />
            <span className="group-open:hidden">Histórico do limite</span>
            <span className="hidden group-open:inline">Ocultar histórico</span>
          </summary>
          <ol className="mt-2 grid gap-1 border-l pl-3 text-xs text-muted-foreground">
            {history.map((entry) => (
              <li key={entry.startsMonth}>
                A partir de {formatYearMonth(entry.startsMonth)}:{" "}
                <span className="text-foreground">
                  {entry.amount === null ? "sem limite" : `${formatMoney(entry.amount)} por mês`}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}
