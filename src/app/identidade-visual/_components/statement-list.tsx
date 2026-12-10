import { type IsoDate, daysBetween, formatCalendarDate } from "@/shared/lib/dates";
import { type Cents, negate, sum } from "@/shared/lib/money";
import { Money } from "@/shared/ui/money";

import {
  DEMO_CATEGORIES,
  DEMO_TODAY,
  type DemoTransaction,
  accountName,
} from "../_data/fictitious";
import { CategoryIcon } from "./category-icon";

/** Valor com sentido: entrada positiva, saída negativa, transferência neutra (0 no saldo do dia). */
export function signedAmount(t: DemoTransaction): Cents {
  return t.kind === "income" ? t.amount : t.kind === "expense" ? negate(t.amount) : t.amount;
}

export function dayLabel(date: IsoDate): string {
  const diff = daysBetween(date, DEMO_TODAY);
  const full = formatCalendarDate(date, { day: "numeric", month: "long" });
  if (diff === 0) return `Hoje, ${full}`;
  if (diff === 1) return `Ontem, ${full}`;
  const weekday = formatCalendarDate(date, { weekday: "long" });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${full}`;
}

/**
 * Extrato agrupado por dia. Cada grupo mostra o saldo do dia (entradas − saídas; transferências
 * entre contas próprias não alteram o total).
 */
export function StatementList({ transactions }: { transactions: readonly DemoTransaction[] }) {
  const groups = new Map<IsoDate, DemoTransaction[]>();
  for (const t of transactions) {
    const list = groups.get(t.date) ?? [];
    list.push(t);
    groups.set(t.date, list);
  }

  return (
    <div>
      {[...groups].map(([date, items]) => {
        const dayTotal = sum(items.filter((t) => t.kind !== "transfer").map(signedAmount));
        return (
          <section key={date} aria-label={dayLabel(date)}>
            <div className="flex items-center justify-between border-y bg-muted/50 px-5 py-1.5 text-xs text-muted-foreground sm:px-6">
              <span>{dayLabel(date)}</span>
              <Money value={dayTotal} size="sm" tone="neutral" className="text-xs" />
            </div>
            <ul>
              {items.map((t) => (
                <StatementRow key={t.id} transaction={t} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function StatementRow({ transaction: t }: { transaction: DemoTransaction }) {
  const secondary =
    t.kind === "transfer" ? "Conta corrente para Poupança" : DEMO_CATEGORIES[t.category];
  return (
    <li className="flex items-center gap-3.5 px-5 py-3 sm:px-6">
      <CategoryIcon category={t.category} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{t.description}</p>
        <p className="truncate text-xs text-muted-foreground">{secondary}</p>
      </div>
      <div className="grid justify-items-end gap-0.5">
        <Money
          value={t.kind === "transfer" ? t.amount : signedAmount(t)}
          tone={t.kind === "transfer" ? "neutral" : "flow"}
          size="sm"
          className="font-medium"
        />
        <span className="text-xs text-muted-foreground">{accountName(t.account)}</span>
      </div>
    </li>
  );
}
