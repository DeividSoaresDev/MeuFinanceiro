import type { Category } from "@/modules/categories";
import type { YearMonth } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";

import { PERIOD_OPTIONS, type HistoryParams } from "./history-params";

export const FIELD =
  "h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-10 sm:text-sm";

/** Filtros do histórico: formulário GET (a URL guarda a consulta; funciona sem JavaScript). */
export function HistoryControls({
  params,
  currentMonth,
  categories,
}: {
  params: HistoryParams;
  currentMonth: YearMonth;
  categories: readonly Category[];
}) {
  const expense = categories.filter((c) => c.kind === "expense");
  return (
    <form
      method="get"
      action="/historico"
      aria-label="Filtros do histórico"
      className="grid grid-cols-1 gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:items-end"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="historico-ate">Até o mês</Label>
        <input
          id="historico-ate"
          name="ate"
          type="month"
          min="2000-01"
          max={currentMonth}
          defaultValue={params.end}
          className={FIELD}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="historico-meses">Período</Label>
        <select
          id="historico-meses"
          name="meses"
          defaultValue={String(params.length)}
          className={FIELD}
        >
          {PERIOD_OPTIONS.map((n) => (
            <option key={n} value={n}>
              Últimos {n} meses
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="historico-categoria">Categoria de despesa</Label>
        <select
          id="historico-categoria"
          name="categoria"
          defaultValue={params.categoryId ?? ""}
          className={FIELD}
        >
          <option value="">Todas as despesas</option>
          {expense.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.archived ? " (arquivada)" : ""}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" className="h-11 sm:h-10">
        Aplicar
      </Button>
    </form>
  );
}
