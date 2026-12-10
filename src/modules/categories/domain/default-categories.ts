// Categorias criadas automaticamente no cadastro (trigger private.create_default_categories, em
// supabase/migrations/…_categories.sql). Esta lista e o SQL precisam ficar iguais: o teste
// tests/db/categories.test.ts compara as duas.
import type { CategoryIconKey } from "./category-icons";

export type CategoryKind = "income" | "expense";

export type DefaultCategory = {
  kind: CategoryKind;
  name: string;
  icon: CategoryIconKey;
  sortOrder: number;
};

export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { kind: "expense", name: "Alimentação", icon: "food", sortOrder: 0 },
  { kind: "expense", name: "Transporte", icon: "transport", sortOrder: 1 },
  { kind: "expense", name: "Moradia", icon: "housing", sortOrder: 2 },
  { kind: "expense", name: "Saúde", icon: "health", sortOrder: 3 },
  { kind: "expense", name: "Lazer", icon: "leisure", sortOrder: 4 },
  { kind: "expense", name: "Compras", icon: "shopping", sortOrder: 5 },
  { kind: "expense", name: "Assinaturas", icon: "subscriptions", sortOrder: 6 },
  { kind: "expense", name: "Educação", icon: "education", sortOrder: 7 },
  { kind: "expense", name: "Outros", icon: "other", sortOrder: 8 },
  { kind: "income", name: "Salário", icon: "salary", sortOrder: 0 },
  { kind: "income", name: "Renda extra", icon: "extra-income", sortOrder: 1 },
  { kind: "income", name: "Serviços", icon: "services", sortOrder: 2 },
  { kind: "income", name: "Outros", icon: "other", sortOrder: 3 },
];
