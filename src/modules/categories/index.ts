// API pública do módulo categories. Outros módulos e as rotas importam SOMENTE daqui.
export {
  CATEGORY_ICON_KEYS,
  CATEGORY_ICON_PATTERN,
  isCategoryIconKey,
} from "./domain/category-icons";
export type { CategoryIconKey } from "./domain/category-icons";
export { DEFAULT_CATEGORIES } from "./domain/default-categories";
export type { CategoryKind, DefaultCategory } from "./domain/default-categories";
export { CategoryIcon } from "./ui/category-icon";
