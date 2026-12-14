// Acesso a public.categories. Sempre com o cliente da sessão: a RLS limita tudo ao próprio
// usuário. O filtro explícito por user_id é redundante com a RLS de propósito (defesa em
// profundidade e uso do índice). Erros inesperados viram DataAccessError, sem dados pessoais.
import { DataAccessError, dbErrorKind, type DbErrorKind } from "@/shared/lib/db-errors";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import type { Database } from "@/shared/types/database.types";

import type { Category } from "../domain/category";
import type { CategoryKind } from "../domain/default-categories";

type CategoryRow = Pick<
  Database["public"]["Tables"]["categories"]["Row"],
  "id" | "kind" | "name" | "icon" | "sort_order" | "archived_at"
>;

const COLUMNS = "id, kind, name, icon, sort_order, archived_at";

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    icon: row.icon,
    sortOrder: row.sort_order,
    archived: row.archived_at !== null,
  };
}

export type WriteResult = { ok: true } | { ok: false; reason: DbErrorKind };

function writeResult(error: { code?: string | null } | null, operation: string): WriteResult {
  const kind = dbErrorKind(error);
  if (kind === null) return { ok: true };
  if (kind === "other") throw new DataAccessError(operation, kind, error?.code);
  return { ok: false, reason: kind };
}

export async function listCategories(userId: string): Promise<Category[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("kind")
    .order("sort_order")
    .order("name");
  if (error) throw new DataAccessError("listar categorias", dbErrorKind(error), error.code);
  return data.map(toCategory);
}

export async function insertCategory(
  userId: string,
  input: { kind: CategoryKind; name: string; icon: string; sortOrder: number },
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("categories").insert({
    user_id: userId,
    kind: input.kind,
    name: input.name,
    icon: input.icon,
    sort_order: input.sortOrder,
  });
  return writeResult(error, "criar categoria");
}

/** Atualiza uma categoria do usuário. `not-found` se nenhuma linha foi afetada. */
async function updateOne(
  userId: string,
  id: string,
  values: Database["public"]["Tables"]["categories"]["Update"],
  operation: string,
): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .update(values)
    .eq("user_id", userId)
    .eq("id", id)
    .select("id");
  const result = writeResult(error, operation);
  if (result.ok && data?.length === 0) return { ok: false, reason: "not-found" };
  return result;
}

export function updateCategory(
  userId: string,
  id: string,
  values: { name: string; icon: string },
): Promise<WriteResult> {
  return updateOne(userId, id, values, "editar categoria");
}

export function setCategoryArchived(
  userId: string,
  id: string,
  archived: boolean,
): Promise<WriteResult> {
  return updateOne(
    userId,
    id,
    { archived_at: archived ? new Date().toISOString() : null },
    archived ? "arquivar categoria" : "restaurar categoria",
  );
}

/** Grava a nova ordem. Não é atômico, mas a ordem é normalizada a cada movimento. */
export async function updateSortOrders(
  userId: string,
  updates: readonly { id: string; sortOrder: number }[],
): Promise<WriteResult> {
  for (const { id, sortOrder } of updates) {
    const result = await updateOne(userId, id, { sort_order: sortOrder }, "reordenar categorias");
    if (!result.ok) return result;
  }
  return { ok: true };
}

/** Apaga uma categoria. `foreign-key` = em uso (movimentações ou limites): deve ser arquivada. */
export async function deleteCategory(userId: string, id: string): Promise<WriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id");
  const result = writeResult(error, "excluir categoria");
  if (result.ok && data?.length === 0) return { ok: false, reason: "not-found" };
  return result;
}
