import { describe, expect, it } from "vitest";

import { transactionSchema, updateTransactionSchema } from "./schemas";

const CATEGORY = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";
const VALID = {
  kind: "expense",
  amount: "49,90",
  categoryId: CATEGORY,
  occurredOn: "2026-12-10",
  description: "",
};

function errorOf(override: Record<string, unknown>, field: string) {
  const result = transactionSchema.safeParse({ ...VALID, ...override });
  expect(result.success).toBe(false);
  return result.error?.issues.find((issue) => issue.path[0] === field)?.message;
}

describe("transactionSchema", () => {
  it("converte o valor para centavos e a descrição vazia para null", () => {
    expect(transactionSchema.parse(VALID)).toEqual({
      kind: "expense",
      amount: 4990,
      categoryId: CATEGORY,
      occurredOn: "2026-12-10",
      description: null,
    });
  });

  it("descrição é opcional mesmo ausente", () => {
    const { description: _omit, ...withoutDescription } = VALID;
    expect(transactionSchema.parse(withoutDescription).description).toBeNull();
  });

  it("normaliza a descrição preenchida", () => {
    expect(
      transactionSchema.parse({ ...VALID, description: "  Mercado   do  bairro " }).description,
    ).toBe("Mercado do bairro");
  });

  it.each([
    ["1.234,56", 123456],
    ["150", 15000],
    ["0,01", 1],
    ["1.000.000.000,00", 100000000000],
  ])("aceita o valor %s", (amount, cents) => {
    expect(transactionSchema.parse({ ...VALID, amount }).amount).toBe(cents);
  });

  it.each([
    ["", "Informe o valor."],
    ["abc", "Valor inválido. Use, por exemplo, 49,90."],
    ["0,00", "O valor deve ser maior que zero."],
    ["-10", "O valor deve ser maior que zero."],
    ["1.000.000.000,01", "Valor acima do permitido (R$ 1 bilhão)."],
  ])("recusa o valor %j", (amount, message) => {
    expect(errorOf({ amount }, "amount")).toBe(message);
  });

  it.each([
    ["", "Informe a data."],
    ["2026-02-30", "Data inválida."],
    ["10/12/2026", "Data inválida."],
    ["1999-12-31", "Use uma data entre 2000 e 2099."],
  ])("recusa a data %j", (occurredOn, message) => {
    expect(errorOf({ occurredOn }, "occurredOn")).toBe(message);
  });

  it("exige categoria e tipo válidos", () => {
    expect(errorOf({ categoryId: "" }, "categoryId")).toBe("Escolha uma categoria.");
    expect(errorOf({ kind: "transfer" }, "kind")).toBe("Escolha receita ou despesa.");
  });

  it("recusa descrição longa ou com caracteres de controle", () => {
    expect(errorOf({ description: "x".repeat(121) }, "description")).toBe(
      "Use no máximo 120 caracteres.",
    );
    expect(errorOf({ description: "Mer\u0007cado" }, "description")).toBe(
      "Use apenas texto comum.",
    );
  });
});

describe("updateTransactionSchema", () => {
  it("exige o id", () => {
    expect(updateTransactionSchema.safeParse(VALID).success).toBe(false);
    expect(updateTransactionSchema.safeParse({ ...VALID, id: CATEGORY }).success).toBe(true);
  });
});
