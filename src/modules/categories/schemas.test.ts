import { describe, expect, it } from "vitest";

import { createCategorySchema, moveCategorySchema, updateCategorySchema } from "./schemas";

const ID = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";

describe("createCategorySchema", () => {
  it("normaliza espaços do nome", () => {
    const parsed = createCategorySchema.parse({
      kind: "expense",
      name: "  Pet   shop ",
      icon: "pets",
    });
    expect(parsed).toEqual({ kind: "expense", name: "Pet shop", icon: "pets" });
  });

  it.each([
    ["nome vazio", { name: "   " }, "name", "Informe o nome."],
    ["nome longo", { name: "x".repeat(41) }, "name", "Use no máximo 40 caracteres."],
    ["caractere de controle", { name: "Pet\u0007" }, "name", "Use apenas texto comum."],
    ["ícone desconhecido", { icon: "rocket" }, "icon", "Escolha um ícone."],
    ["tipo inválido", { kind: "transfer" }, "kind", "Escolha receita ou despesa."],
  ])("recusa %s", (_case, override, field, message) => {
    const result = createCategorySchema.safeParse({
      kind: "expense",
      name: "Pets",
      icon: "pets",
      ...override,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.find((i) => i.path[0] === field)?.message).toBe(message);
  });
});

describe("updateCategorySchema", () => {
  it("exige um id válido", () => {
    expect(updateCategorySchema.safeParse({ id: "x", name: "A", icon: "other" }).success).toBe(
      false,
    );
    expect(updateCategorySchema.safeParse({ id: ID, name: "A", icon: "other" }).success).toBe(true);
  });
});

describe("moveCategorySchema", () => {
  it("aceita só up/down", () => {
    expect(moveCategorySchema.safeParse({ id: ID, direction: "up" }).success).toBe(true);
    expect(moveCategorySchema.safeParse({ id: ID, direction: "left" }).success).toBe(false);
  });
});
