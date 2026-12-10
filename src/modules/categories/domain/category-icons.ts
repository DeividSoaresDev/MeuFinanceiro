// Ícones disponíveis para categorias. A chave é o que fica salvo em `categories.icon`; o banco
// aceita apenas chaves com o formato de CATEGORY_ICON_PATTERN, e a validação da aplicação aceita
// só as listadas aqui. O desenho de cada uma fica em ui/category-icon.tsx.
export const CATEGORY_ICON_KEYS = [
  "food",
  "groceries",
  "transport",
  "fuel",
  "housing",
  "utilities",
  "health",
  "fitness",
  "leisure",
  "travel",
  "shopping",
  "clothing",
  "subscriptions",
  "phone",
  "education",
  "kids",
  "pets",
  "gifts",
  "coffee",
  "salary",
  "extra-income",
  "services",
  "other",
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

/** Mesmo formato do CHECK em `categories.icon`. */
export const CATEGORY_ICON_PATTERN = /^[a-z][a-z-]{0,31}$/;

export function isCategoryIconKey(value: unknown): value is CategoryIconKey {
  return typeof value === "string" && (CATEGORY_ICON_KEYS as readonly string[]).includes(value);
}
