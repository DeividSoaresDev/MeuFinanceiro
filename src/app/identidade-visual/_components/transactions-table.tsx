"use client";

import { Ellipsis, Search, SearchX, X } from "lucide-react";
import { useMemo, useState } from "react";

import { formatCalendarDate } from "@/shared/lib/dates";
import { negate, sum } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { EmptyState } from "@/shared/ui/empty-state";
import { Input } from "@/shared/ui/input";
import { Money } from "@/shared/ui/money";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";

import {
  DEMO_CATEGORIES,
  DEMO_TRANSACTIONS,
  type DemoCategoryId,
  type DemoTransaction,
  accountName,
} from "../_data/fictitious";
import { CategoryIcon } from "./category-icon";
import { StatementList, signedAmount } from "./statement-list";

type KindFilter = "all" | DemoTransaction["kind"];

const KIND_LABELS: Record<KindFilter, string> = {
  all: "Todos os tipos",
  income: "Receitas",
  expense: "Despesas",
  transfer: "Transferências",
};

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function TransactionsTable() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [category, setCategory] = useState<"all" | DemoCategoryId>("all");

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return DEMO_TRANSACTIONS.filter(
      (t) =>
        (kind === "all" || t.kind === kind) &&
        (category === "all" || t.category === category) &&
        (q === "" ||
          normalize(`${t.description} ${t.note ?? ""} ${DEMO_CATEGORIES[t.category]}`).includes(q)),
    );
  }, [query, kind, category]);

  const inflow = sum(filtered.filter((t) => t.kind === "income").map((t) => t.amount));
  const outflow = sum(filtered.filter((t) => t.kind === "expense").map((t) => t.amount));
  const hasFilters = query !== "" || kind !== "all" || category !== "all";

  function clearFilters() {
    setQuery("");
    setKind("all");
    setCategory("all");
  }

  return (
    <div className="rounded-xl border bg-card">
      {/* Filtros: uma linha acima dos dados */}
      <div className="grid gap-3 border-b p-4 sm:grid-cols-[1fr_auto_auto] sm:p-5">
        <label className="relative block">
          <span className="sr-only">Buscar movimentações</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por descrição ou categoria"
            className="h-10 pl-9"
          />
        </label>
        <Select value={kind} onValueChange={(v) => setKind(v as KindFilter)}>
          <SelectTrigger className="h-10 w-full sm:w-44" aria-label="Tipo de movimentação">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(KIND_LABELS) as KindFilter[]).map((k) => (
              <SelectItem key={k} value={k}>
                {KIND_LABELS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={(v) => setCategory(v as "all" | DemoCategoryId)}>
          <SelectTrigger className="h-10 w-full sm:w-48" aria-label="Categoria">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {(Object.keys(DEMO_CATEGORIES) as DemoCategoryId[]).map((id) => (
              <SelectItem key={id} value={id}>
                {DEMO_CATEGORIES[id]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-5">
        <p className="text-muted-foreground" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "movimentação" : "movimentações"}
        </p>
        <div className="flex items-center gap-5">
          <span className="flex items-baseline gap-2">
            <span className="text-xs text-muted-foreground">Entradas</span>
            <Money value={inflow} tone="flow" size="sm" className="font-medium" />
          </span>
          <span className="flex items-baseline gap-2">
            <span className="text-xs text-muted-foreground">Saídas</span>
            <Money value={negate(outflow)} tone="flow" size="sm" className="font-medium" />
          </span>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden data-icon="inline-start" />
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-4 pt-0 sm:p-5 sm:pt-0">
          <EmptyState
            icon={SearchX}
            title="Nenhuma movimentação encontrada"
            description="Nenhum lançamento de dezembro corresponde à busca e aos filtros escolhidos."
            action={
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Limpar filtros
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* Celular: extrato agrupado por dia */}
          <div className="border-t md:hidden">
            <StatementList transactions={filtered} />
          </div>

          {/* Computador e tablet: tabela */}
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-24 pl-5">Data</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Conta</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="w-12 pr-5">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="pl-5 text-muted-foreground">
                    <time dateTime={t.date}>
                      {formatCalendarDate(t.date, { day: "2-digit", month: "2-digit" })}
                    </time>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <CategoryIcon category={t.category} className="size-8" />
                      <div className="min-w-0">
                        <p className="font-medium">{t.description}</p>
                        {t.note && <p className="text-xs text-muted-foreground">{t.note}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {DEMO_CATEGORIES[t.category]}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {t.kind === "transfer"
                      ? "Conta corrente para Poupança"
                      : accountName(t.account)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Money
                      value={t.kind === "transfer" ? t.amount : signedAmount(t)}
                      tone={t.kind === "transfer" ? "neutral" : "flow"}
                      size="sm"
                      className="font-medium"
                    />
                  </TableCell>
                  <TableCell className="pr-5">
                    <RowActions description={t.description} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="pl-5 text-muted-foreground">
                  Resultado das movimentações listadas
                </TableCell>
                <TableCell className="text-right">
                  <Money
                    value={sum(filtered.filter((t) => t.kind !== "transfer").map(signedAmount))}
                    tone="balance"
                    size="sm"
                    className="font-semibold"
                  />
                </TableCell>
                <TableCell className="pr-5" />
              </TableRow>
            </TableFooter>
          </Table>
        </>
      )}
    </div>
  );
}

function RowActions({ description }: { description: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Ações de ${description}`}>
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Demonstração
        </DropdownMenuLabel>
        <DropdownMenuItem>Editar</DropdownMenuItem>
        <DropdownMenuItem>Duplicar</DropdownMenuItem>
        <DropdownMenuItem>Ver histórico de alterações</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">Excluir</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
