"use client";

import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";

import type { Category } from "@/modules/categories";
import {
  firstDayOfMonth,
  formatCalendarDate,
  isIsoDate,
  yearMonthOf,
  type YearMonth,
} from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import {
  PAGE_SIZE,
  transactionsHref as hrefFor,
  hasExtraFilters,
  normalizeSearch,
  periodBounds,
  shiftMonth,
  type TransactionFilters,
} from "../domain/filters";
import type { TransactionKind } from "../domain/monthly-summary";

function monthLabel(month: YearMonth): string {
  const text = formatCalendarDate(firstDayOfMonth(month), { month: "long", year: "numeric" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Filtros da lista: mês (com setas) ou intervalo de datas, busca, tipo e categoria. Tudo vai
 * para a URL; a página do servidor lê de lá (dá para recarregar e voltar).
 */
export function TransactionFiltersBar({
  filters,
  categories,
}: {
  filters: TransactionFilters;
  categories: readonly Category[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const ids = { search: useId(), kind: useId(), category: useId(), from: useId(), to: useId() };
  const bounds = periodBounds(filters.period);
  const [showMore, setShowMore] = useState(
    filters.period.type === "range" || hasExtraFilters(filters),
  );

  const go = (next: TransactionFilters) =>
    startTransition(() => router.push(hrefFor({ ...next, limit: PAGE_SIZE })));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const kind = String(data.get("tipo") ?? "");
    const category = String(data.get("categoria") ?? "");
    const from = String(data.get("de") ?? "");
    const to = String(data.get("ate") ?? "");
    const useRange = isIsoDate(from) && isIsoDate(to);
    go({
      period: useRange
        ? { type: "range", from: from <= to ? from : to, to: from <= to ? to : from }
        : filters.period.type === "month"
          ? filters.period
          : { type: "month", month: yearMonthOf(bounds.to) },
      kind: kind === "income" || kind === "expense" ? (kind as TransactionKind) : null,
      categoryId: category || null,
      search: normalizeSearch(String(data.get("busca") ?? "")),
      limit: PAGE_SIZE,
    });
  };

  const visibleCategories = categories.filter((c) => !filters.kind || c.kind === filters.kind);

  return (
    // grid-cols-1 (minmax(0, 1fr)) e min-w-0 nos campos: um <select> cresce até a opção mais
    // longa (nome de categoria) e esticava a página no celular.
    <div className="grid grid-cols-1 gap-3" aria-busy={pending || undefined}>
      {filters.period.type === "month" ? (
        <nav aria-label="Mês" className="flex items-center justify-between gap-2">
          <Link
            href={hrefFor(shiftMonth(filters, -1))}
            aria-label="Mês anterior"
            className="inline-flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:size-9"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <h2 className="text-base font-medium" aria-live="polite">
            {monthLabel(filters.period.month)}
          </h2>
          <Link
            href={hrefFor(shiftMonth(filters, 1))}
            aria-label="Próximo mês"
            className="inline-flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:size-9"
          >
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        </nav>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-medium">
            {formatCalendarDate(bounds.from, { day: "numeric", month: "short", year: "numeric" })} a{" "}
            {formatCalendarDate(bounds.to, { day: "numeric", month: "short", year: "numeric" })}
          </h2>
          <Button
            variant="ghost"
            className="h-10"
            onClick={() =>
              go({
                ...filters,
                period: { type: "month", month: yearMonthOf(bounds.to) },
              })
            }
          >
            Ver por mês
          </Button>
        </div>
      )}

      <form
        role="search"
        onSubmit={onSubmit}
        className="grid grid-cols-1 gap-3"
        key={hrefFor(filters)}
      >
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Label htmlFor={ids.search} className="sr-only">
              Buscar na descrição ou categoria
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id={ids.search}
              name="busca"
              type="search"
              enterKeyHint="search"
              placeholder="Buscar"
              defaultValue={filters.search ?? ""}
              maxLength={120}
              className="h-11 pl-9 sm:h-10"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 sm:h-10"
            aria-expanded={showMore}
            aria-controls={`${ids.search}-mais`}
            onClick={() => setShowMore((v) => !v)}
          >
            <SlidersHorizontal aria-hidden />
            <span className="sr-only sm:not-sr-only">Filtros</span>
          </Button>
          <Button type="submit" className="h-11 sm:h-10" disabled={pending}>
            Buscar
          </Button>
        </div>

        <div
          id={`${ids.search}-mais`}
          hidden={!showMore}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="grid gap-1.5">
            <Label htmlFor={ids.kind}>Tipo</Label>
            <select
              id={ids.kind}
              name="tipo"
              defaultValue={filters.kind ?? ""}
              className="h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base sm:h-10 sm:text-sm"
            >
              <option value="">Receitas e despesas</option>
              <option value="expense">Só despesas</option>
              <option value="income">Só receitas</option>
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={ids.category}>Categoria</Label>
            <select
              id={ids.category}
              name="categoria"
              defaultValue={filters.categoryId ?? ""}
              className="h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base sm:h-10 sm:text-sm"
            >
              <option value="">Todas</option>
              {visibleCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.kind === "income" ? "Receita · " : "Despesa · "}
                  {c.name}
                  {c.archived ? " (arquivada)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={ids.from}>De</Label>
            <Input
              id={ids.from}
              name="de"
              type="date"
              min="2000-01-01"
              max="2099-12-31"
              defaultValue={filters.period.type === "range" ? bounds.from : ""}
              className="h-11 sm:h-10"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={ids.to}>Até</Label>
            <Input
              id={ids.to}
              name="ate"
              type="date"
              min="2000-01-01"
              max="2099-12-31"
              defaultValue={filters.period.type === "range" ? bounds.to : ""}
              className="h-11 sm:h-10"
            />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Preencha &ldquo;De&rdquo; e &ldquo;Até&rdquo; para um período diferente de um mês.
          </p>
        </div>
      </form>

      {hasExtraFilters(filters) && (
        <Button
          variant="ghost"
          className="h-10 justify-self-start"
          onClick={() => go({ ...filters, kind: null, categoryId: null, search: null })}
        >
          <X aria-hidden />
          Limpar filtros
        </Button>
      )}
    </div>
  );
}
