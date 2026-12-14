// Acesso a public.transactions e às funções de busca. Sempre com o cliente da sessão (RLS).
// O filtro por user_id é redundante com a RLS de propósito (defesa em profundidade).
// Valores vindos do banco entram por toCents/toIsoDate, que validam.
import { toIsoDate, toYearMonth, type IsoDate, type YearMonth } from "@/shared/lib/dates";
import { DataAccessError, dbErrorKind, type DbErrorKind } from "@/shared/lib/db-errors";
import { toCents, type Cents } from "@/shared/lib/money";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import type { Database } from "@/shared/types/database.types";

import { PAGE_SIZE, periodBounds, type TransactionFilters } from "../domain/filters";
import type { MonthlyCategoryTotal, TransactionKind } from "../domain/monthly-summary";
import type { Transaction } from "../domain/transaction";
import type { TransactionInput } from "../schemas";

type Row = Database["public"]["Tables"]["transactions"]["Row"];
const COLUMNS = "id, kind, amount, description, category_id, occurred_on";
// Para ordenar o resultado de uma função (rpc) por uma coluna, o PostgREST exige que ela esteja
// no select: sem isso, o Supabase real responde 42703 ("column transactions.created_at does not
// exist"). O PGlite não tem PostgREST e não pega este caso; o E2E real pega.
const LIST_COLUMNS = `${COLUMNS}, created_at`;

function toTransaction(
  row: Pick<Row, "id" | "kind" | "amount" | "description" | "category_id" | "occurred_on">,
): Transaction {
  return {
    id: row.id,
    kind: row.kind,
    amount: toCents(row.amount),
    description: row.description,
    categoryId: row.category_id,
    occurredOn: toIsoDate(row.occurred_on),
  };
}

function rpcArgs(filters: TransactionFilters) {
  const { from, to } = periodBounds(filters.period);
  return {
    p_from: from,
    p_to: to,
    p_kind: filters.kind,
    p_category_id: filters.categoryId,
    p_search: filters.search,
  };
}

export type WriteResult = { ok: true } | { ok: false; reason: DbErrorKind };

function writeResult(error: { code?: string | null } | null, operation: string): WriteResult {
  const kind = dbErrorKind(error);
  if (kind === null) return { ok: true };
  if (kind === "other") throw new DataAccessError(operation, kind, error?.code);
  return { ok: false, reason: kind };
}

/** Página da lista filtrada: mais recentes primeiro; `hasMore` se há além do limite. */
export async function listTransactions(
  userId: string,
  filters: TransactionFilters,
): Promise<{ items: Transaction[]; hasMore: boolean }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .rpc("filtered_transactions", rpcArgs(filters))
    .select(LIST_COLUMNS)
    .eq("user_id", userId)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(0, filters.limit); // limit + 1 linhas: a extra só indica que há mais
  if (error) throw new DataAccessError("listar movimentações", dbErrorKind(error), error.code);
  const rows = data ?? [];
  return {
    items: rows.slice(0, filters.limit).map(toTransaction),
    hasMore: rows.length > filters.limit,
  };
}

export type Totals = Record<TransactionKind, { total: Cents; count: number }>;

/** Receitas e despesas do conjunto filtrado, somadas no banco. */
export async function transactionTotals(filters: TransactionFilters): Promise<Totals> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("transaction_totals", rpcArgs(filters));
  if (error) throw new DataAccessError("somar movimentações", dbErrorKind(error), error.code);
  const totals: Totals = {
    income: { total: toCents(0), count: 0 },
    expense: { total: toCents(0), count: 0 },
  };
  for (const row of data ?? []) {
    if (row.kind === "income" || row.kind === "expense") {
      totals[row.kind] = { total: toCents(row.total), count: row.transaction_count };
    }
  }
  return totals;
}

/** Receitas e despesas de um intervalo de datas (inclusive), somadas no banco. */
export function totalsBetween(from: IsoDate, to: IsoDate): Promise<Totals> {
  return transactionTotals({
    period: { type: "range", from, to },
    kind: null,
    categoryId: null,
    search: null,
    limit: PAGE_SIZE,
  });
}

/** O PostgREST devolve no máximo 1000 linhas por resposta: a leitura da view é paginada. */
const VIEW_PAGE = 1000;

/**
 * Totais por mês, tipo e categoria (view monthly_category_totals) de `from` a `to`, inclusive.
 * São poucas linhas (meses × categorias), mas a leitura percorre todas as páginas para nunca
 * somar um conjunto cortado.
 */
export async function listMonthlyTotals(
  userId: string,
  from: YearMonth,
  to: YearMonth,
): Promise<MonthlyCategoryTotal[]> {
  const supabase = await createSupabaseServerClient();
  const rows: MonthlyCategoryTotal[] = [];
  for (let offset = 0; ; offset += VIEW_PAGE) {
    const { data, error } = await supabase
      .from("monthly_category_totals")
      .select("month, kind, category_id, total, transaction_count")
      .eq("user_id", userId)
      .gte("month", from)
      .lte("month", to)
      .order("month")
      .order("kind")
      .order("category_id")
      .range(offset, offset + VIEW_PAGE - 1);
    if (error) {
      throw new DataAccessError("somar movimentações por mês", dbErrorKind(error), error.code);
    }
    for (const row of data) {
      rows.push({
        month: toYearMonth(row.month),
        kind: row.kind,
        categoryId: row.category_id,
        total: toCents(row.total),
        transactionCount: row.transaction_count,
      });
    }
    if (data.length < VIEW_PAGE) return rows;
  }
}

/** As movimentações mais recentes (data, depois ordem de registro). */
export async function listRecentTransactions(
  userId: string,
  limit: number,
): Promise<Transaction[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) {
    throw new DataAccessError("listar movimentações recentes", dbErrorKind(error), error.code);
  }
  return data.map(toTransaction);
}

export async function getTransaction(userId: string, id: string): Promise<Transaction | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new DataAccessError("ler movimentação", dbErrorKind(error), error.code);
  return data ? toTransaction(data) : null;
}

function toColumns(input: TransactionInput) {
  return {
    kind: input.kind,
    amount: input.amount,
    description: input.description,
    category_id: input.categoryId,
    occurred_on: input.occurredOn,
  };
}

export async function insertTransaction(
  userId: string,
  input: TransactionInput,
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("transactions")
    .insert({ user_id: userId, ...toColumns(input) });
  return writeResult(error, "registrar movimentação");
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: TransactionInput,
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("transactions")
    .update(toColumns(input))
    .eq("user_id", userId)
    .eq("id", id)
    .select("id");
  const result = writeResult(error, "editar movimentação");
  if (result.ok && data?.length === 0) return { ok: false, reason: "not-found" };
  return result;
}

/** Exclusão definitiva. O registro anterior fica no audit_log (trigger no banco). */
export async function deleteTransaction(userId: string, id: string): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id");
  const result = writeResult(error, "excluir movimentação");
  if (result.ok && data?.length === 0) return { ok: false, reason: "not-found" };
  return result;
}
