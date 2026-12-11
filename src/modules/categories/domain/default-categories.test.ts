import { describe, expect, it } from "vitest";

import { isCategoryIconKey } from "./category-icons";
import { DEFAULT_CATEGORIES } from "./default-categories";

const names = (kind: "income" | "expense") =>
  DEFAULT_CATEGORIES.filter((c) => c.kind === kind).map((c) => c.name);

describe("categorias iniciais", () => {
  it("são as aprovadas no escopo, na ordem", () => {
    expect(names("expense")).toEqual([
      "Alimentação",
      "Transporte",
      "Moradia",
      "Saúde",
      "Lazer",
      "Compras",
      "Assinaturas",
      "Educação",
      "Outros",
    ]);
    expect(names("income")).toEqual(["Salário", "Renda extra", "Serviços", "Outros"]);
  });

  it("têm ícones válidos e ordem sequencial por tipo", () => {
    for (const kind of ["income", "expense"] as const) {
      const items = DEFAULT_CATEGORIES.filter((c) => c.kind === kind);
      expect(items.map((c) => c.sortOrder)).toEqual(items.map((_, i) => i));
      for (const item of items) expect(isCategoryIconKey(item.icon)).toBe(true);
    }
  });
});
