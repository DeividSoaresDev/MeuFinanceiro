// Junta o palpite da IA (fallback opcional) ao que parseSpokenEntry já achou. A IA só preenche o
// que faltou; o que a função local entendeu não muda. Tudo que vem da IA é conferido aqui (valor
// dentro dos limites, categoria existente, ativa e do tipo certo) e marcado como suposição.
import { toCents } from "@/shared/lib/money";

import type { TransactionKind } from "./monthly-summary";
import {
  normalizeSpoken,
  type SpokenAssumedField,
  type SpokenCategory,
  type SpokenEntry,
} from "./parse-spoken-entry";
import { MAX_TRANSACTION_AMOUNT } from "./transaction";

/** O que a IA devolve (já validado como formato; o conteúdo é conferido aqui). */
export type SpokenGuess = {
  kind: TransactionKind | null;
  amountCents: number | null;
  categoryName: string | null;
};

export function mergeSpokenGuess(
  entry: SpokenEntry,
  guess: SpokenGuess,
  categories: readonly SpokenCategory[],
): SpokenEntry {
  const missing = [...entry.missing];
  const assumed = new Set<SpokenAssumedField>(entry.assumed);
  let { kind, amountCents, categoryId } = entry;
  const kindWasAssumed = entry.assumed.includes("kind");

  if (
    amountCents === null &&
    guess.amountCents !== null &&
    Number.isSafeInteger(guess.amountCents) &&
    guess.amountCents > 0 &&
    guess.amountCents <= MAX_TRANSACTION_AMOUNT
  ) {
    amountCents = toCents(guess.amountCents);
    assumed.add("amount");
  }

  if (categoryId === null && guess.categoryName) {
    const name = normalizeSpoken(guess.categoryName).trim();
    // Com o tipo dito na frase, a categoria tem de ser desse tipo; sem ele, vale o da IA.
    const wantedKind = kindWasAssumed ? (guess.kind ?? kind) : kind;
    const category = categories.find(
      (c) => !c.archived && c.kind === wantedKind && normalizeSpoken(c.name).trim() === name,
    );
    if (category) {
      categoryId = category.id;
      kind = category.kind;
      assumed.add("categoryId");
    }
  }

  return {
    ...entry,
    kind,
    amountCents,
    categoryId,
    missing: missing.filter(
      (field) =>
        (field === "amount" && amountCents === null) ||
        (field === "categoryId" && categoryId === null),
    ),
    assumed: [...assumed],
  };
}
