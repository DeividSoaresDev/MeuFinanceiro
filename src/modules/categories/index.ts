// API pública do módulo categories. Outros módulos e as rotas importam SOMENTE daqui.
export {
  CATEGORY_ICON_KEYS,
  CATEGORY_ICON_PATTERN,
  isCategoryIconKey,
} from "./domain/category-icons";
export type { CategoryIconKey } from "./domain/category-icons";
export { DEFAULT_CATEGORIES } from "./domain/default-categories";
export type { CategoryKind, DefaultCategory } from "./domain/default-categories";
export { CATEGORY_KIND_LABEL, sortCategories } from "./domain/category";
export type { Category } from "./domain/category";

// Leituras (Server Components)
export { getAllCategories, getCategoriesByKind } from "./application/queries";
export type { CategoriesByKind } from "./application/queries";

// Telas
export { CategoryIcon } from "./ui/category-icon";
export { CategoryManager } from "./ui/category-manager";
