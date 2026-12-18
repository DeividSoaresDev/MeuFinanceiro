import { describe, expect, it } from "vitest";

import type { IsoDate } from "@/shared/lib/dates";

import { mergeSpokenGuess } from "./merge-spoken-guess";
import { parseSpokenEntry, type SpokenCategory } from "./parse-spoken-entry";

const TODAY = "2026-12-17" as IsoDate;
const CATEGORIES: SpokenCategory[] = [
  { id: "food", kind: "expense", name: "Alimentação" },
  { id: "pets", kind: "expense", name: "Pets" },
  { id: "old", kind: "expense", name: "Antiga", archived: true },
  { id: "salary", kind: "income", name: "Salário" },
];
const parse = (phrase: string) => parseSpokenEntry(phrase, CATEGORIES, TODAY);

describe("mergeSpokenGuess", () => {
  it("preenche só o que faltou e marca como suposição", () => {
    const entry = parse("gastei uns trocados com o cachorro");
    const merged = mergeSpokenGuess(
      entry,
      { kind: "expense", amountCents: 1500, categoryName: "pets" },
      CATEGORIES,
    );
    expect(merged).toMatchObject({ amountCents: 1500, categoryId: "pets", missing: [] });
    expect(merged.assumed).toEqual(expect.arrayContaining(["amount", "categoryId"]));
  });

  it("não muda o que a função local já achou", () => {
    const entry = parse("gastei 35 no mercado");
    const merged = mergeSpokenGuess(
      entry,
      { kind: "income", amountCents: 999, categoryName: "Salário" },
      CATEGORIES,
    );
    expect(merged).toMatchObject({ kind: "expense", amountCents: 3500, categoryId: "food" });
  });

  it("recusa valor fora dos limites ou fracionário", () => {
    const entry = parse("gastei com o cachorro");
    for (const amountCents of [0, -5, 1.5, 100_000_000_001]) {
      const merged = mergeSpokenGuess(
        entry,
        { kind: null, amountCents, categoryName: null },
        CATEGORIES,
      );
      expect(merged.amountCents).toBeNull();
      expect(merged.missing).toContain("amount");
    }
  });

  it("recusa categoria inexistente, arquivada ou de outro tipo dito na frase", () => {
    const entry = parse("paguei 20 com o cachorro");
    for (const categoryName of ["Viagem", "Antiga", "Salário"]) {
      const merged = mergeSpokenGuess(
        entry,
        { kind: null, amountCents: null, categoryName },
        CATEGORIES,
      );
      expect(merged.categoryId).toBeNull();
    }
  });

  it("sem verbo na frase, aceita o tipo da categoria escolhida pela IA", () => {
    const entry = parse("o pagamento da empresa 3000");
    const merged = mergeSpokenGuess(
      entry,
      { kind: "income", amountCents: null, categoryName: "salario" },
      CATEGORIES,
    );
    expect(merged).toMatchObject({ kind: "income", categoryId: "salary", missing: [] });
  });
});
