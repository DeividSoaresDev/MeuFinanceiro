// Leituras de categorias para as páginas (Server Components). Sempre atrás de requireUser().
import { cache } from "react";

import { requireUser } from "@/modules/auth";

import { sortCategories, type Category } from "../domain/category";
import type { CategoryKind } from "../domain/default-categories";
import { listCategories } from "../infrastructure/category-repository";

export type CategoriesByKind = Record<CategoryKind, { active: Category[]; archived: Category[] }>;

/** Todas as categorias do usuário, separadas por tipo e situação, já ordenadas. */
export async function getCategoriesByKind(): Promise<CategoriesByKind> {
  const user = await requireUser();
  const all = await listCategories(user.id);
  const group = (kind: CategoryKind) => {
    const ofKind = sortCategories(all.filter((c) => c.kind === kind));
    return {
      active: ofKind.filter((c) => !c.archived),
      archived: ofKind.filter((c) => c.archived),
    };
  };
  return { expense: group("expense"), income: group("income") };
}

/**
 * Todas as categorias (ativas e arquivadas), ordenadas: para filtros e para nomear lançamentos.
 * Memorizada por requisição (React `cache`): o painel e o planejamento pedem a lista em vários
 * lugares e o banco é consultado uma vez só.
 */
export const getAllCategories = cache(async (): Promise<Category[]> => {
  const user = await requireUser();
  return sortCategories(await listCategories(user.id));
});
