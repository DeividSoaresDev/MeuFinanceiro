// Categoria e regras de ordenação (funções puras).
import type { CategoryIconKey } from "./category-icons";
import type { CategoryKind } from "./default-categories";

export type Category = {
  id: string;
  kind: CategoryKind;
  name: string;
  /** Chave de ícone guardada no banco (pode ser desconhecida se vier de versão futura). */
  icon: CategoryIconKey | string;
  sortOrder: number;
  /** Arquivada: some das opções de lançamento, mas continua nas movimentações. */
  archived: boolean;
};

export type MoveDirection = "up" | "down";

export const CATEGORY_KIND_LABEL: Record<CategoryKind, string> = {
  expense: "Despesa",
  income: "Receita",
};

/** Ordem de exibição: sort_order, depois nome (pt-BR), para ser estável mesmo com empates. */
export function sortCategories<T extends Pick<Category, "sortOrder" | "name">>(
  categories: readonly T[],
): T[] {
  return [...categories].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt-BR"),
  );
}

/**
 * Nova ordem (lista de ids) depois de mover `id` uma posição para cima ou para baixo.
 * Devolve `null` se não há o que mover (id ausente ou já na ponta).
 */
export function moveInOrder(
  orderedIds: readonly string[],
  id: string,
  direction: MoveDirection,
): string[] | null {
  const index = orderedIds.indexOf(id);
  if (index === -1) return null;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= orderedIds.length) return null;
  const next = [...orderedIds];
  [next[index], next[target]] = [next[target] as string, next[index] as string];
  return next;
}

/**
 * Atualizações de sort_order necessárias para que a ordem passe a ser 0, 1, 2… na sequência
 * dada. Só devolve as que mudam (normaliza buracos e empates de quebra).
 */
export function sortOrderUpdates(
  current: readonly Pick<Category, "id" | "sortOrder">[],
  orderedIds: readonly string[],
): { id: string; sortOrder: number }[] {
  const byId = new Map(current.map((c) => [c.id, c.sortOrder]));
  return orderedIds.flatMap((id, sortOrder) =>
    byId.get(id) === sortOrder ? [] : [{ id, sortOrder }],
  );
}

/** sort_order de uma categoria nova: depois da última do mesmo tipo. */
export function nextSortOrder(categories: readonly Pick<Category, "sortOrder">[]): number {
  return categories.reduce((max, c) => Math.max(max, c.sortOrder + 1), 0);
}
