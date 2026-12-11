"use server";

// Server Actions de categorias. Endpoints públicos: validar (Zod) → autorizar (requireUser) →
// domínio/repositório → revalidar. A RLS no banco é a última barreira.
import { revalidatePath } from "next/cache";

import { requireUser } from "@/modules/auth";
import { formFailure, validationFailure, type ActionResult } from "@/shared/lib/action-result";

import { moveInOrder, nextSortOrder, sortCategories, sortOrderUpdates } from "../domain/category";
import {
  deleteCategory,
  insertCategory,
  listCategories,
  setCategoryArchived,
  updateCategory,
  updateSortOrders,
  type WriteResult,
} from "../infrastructure/category-repository";
import {
  categoryIdSchema,
  createCategorySchema,
  moveCategorySchema,
  updateCategorySchema,
} from "../schemas";

const DUPLICATE_NAME = "Já existe uma categoria ativa com esse nome neste tipo.";
const NOT_FOUND = "Categoria não encontrada. Atualize a página e tente de novo.";
const GENERIC = "Não foi possível salvar. Tente de novo.";

function failureFor(result: Extract<WriteResult, { ok: false }>): ActionResult {
  switch (result.reason) {
    case "unique":
      return formFailure(DUPLICATE_NAME, { name: DUPLICATE_NAME });
    case "not-found":
      return formFailure(NOT_FOUND);
    default:
      return formFailure(GENERIC);
  }
}

function revalidateAll() {
  // Categorias aparecem em várias telas (lançamento, filtros, listas): revalida a área logada.
  revalidatePath("/", "layout");
}

export async function createCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireUser();

  const sameKind = (await listCategories(user.id)).filter((c) => c.kind === parsed.data.kind);
  const result = await insertCategory(user.id, {
    ...parsed.data,
    sortOrder: nextSortOrder(sameKind),
  });
  if (!result.ok) return failureFor(result);

  revalidateAll();
  return { ok: true, message: `Categoria "${parsed.data.name}" criada.` };
}

export async function updateCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = updateCategorySchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireUser();

  const result = await updateCategory(user.id, parsed.data.id, {
    name: parsed.data.name,
    icon: parsed.data.icon,
  });
  if (!result.ok) return failureFor(result);

  revalidateAll();
  return { ok: true, message: "Categoria atualizada." };
}

async function setArchived(input: unknown, archived: boolean): Promise<ActionResult> {
  const parsed = categoryIdSchema.safeParse(input);
  if (!parsed.success) return formFailure(NOT_FOUND);
  const user = await requireUser();

  const result = await setCategoryArchived(user.id, parsed.data, archived);
  if (!result.ok) {
    // Restaurar pode colidir com uma ativa de mesmo nome.
    if (result.reason === "unique") {
      return formFailure(
        "Já existe uma categoria ativa com esse nome. Renomeie uma delas antes de restaurar.",
      );
    }
    return failureFor(result);
  }

  revalidateAll();
  return { ok: true, message: archived ? "Categoria arquivada." : "Categoria restaurada." };
}

export async function archiveCategoryAction(id: unknown): Promise<ActionResult> {
  return setArchived(id, true);
}

export async function restoreCategoryAction(id: unknown): Promise<ActionResult> {
  return setArchived(id, false);
}

export async function moveCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = moveCategorySchema.safeParse(input);
  if (!parsed.success) return formFailure(NOT_FOUND);
  const user = await requireUser();

  const all = await listCategories(user.id);
  const moving = all.find((c) => c.id === parsed.data.id);
  if (!moving || moving.archived) return formFailure(NOT_FOUND);

  const siblings = sortCategories(all.filter((c) => c.kind === moving.kind && !c.archived));
  const order = moveInOrder(
    siblings.map((c) => c.id),
    moving.id,
    parsed.data.direction,
  );
  if (!order) return { ok: true };

  const result = await updateSortOrders(user.id, sortOrderUpdates(siblings, order));
  if (!result.ok) return failureFor(result);

  revalidateAll();
  return { ok: true };
}

export async function deleteCategoryAction(id: unknown): Promise<ActionResult> {
  const parsed = categoryIdSchema.safeParse(id);
  if (!parsed.success) return formFailure(NOT_FOUND);
  const user = await requireUser();

  const result = await deleteCategory(user.id, parsed.data);
  if (!result.ok) {
    if (result.reason === "foreign-key") {
      return formFailure(
        "Esta categoria tem movimentações ou limites registrados e não pode ser excluída. Ela continua arquivada.",
      );
    }
    return failureFor(result);
  }

  revalidateAll();
  return { ok: true, message: "Categoria excluída." };
}
