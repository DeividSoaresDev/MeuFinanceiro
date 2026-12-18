// Rascunho de lançamento vindo da voz: o que a Server Action devolve e o que o formulário recebe.
// Só dados de formulário (texto do valor como a pessoa digitaria); nada é salvo até "Salvar".
import type { IsoDate } from "@/shared/lib/dates";

import type { TransactionKind } from "./monthly-summary";
import type { SpokenAssumedField, SpokenMissingField } from "./parse-spoken-entry";

/** Uma frase por vez: o reconhecimento para no silêncio; texto digitado tem o mesmo teto. */
export const SPOKEN_PHRASE_MAX_LENGTH = 300;

export type SpokenDraftFields = {
  /** A frase como foi entendida, mostrada em "Você disse: …". */
  phrase: string;
  kind: TransactionKind;
  /** Texto do valor ("35,00") ou vazio. */
  amount: string;
  /** Id da categoria ou vazio. */
  categoryId: string;
  occurredOn: IsoDate;
  description: string;
  missing: SpokenMissingField[];
  assumed: SpokenAssumedField[];
};

export type SpokenDraft = SpokenDraftFields & {
  /** Muda a cada frase: o formulário recomeça com o rascunho novo. */
  id: string;
  /** Já salvo: não preenche mais o formulário. */
  saved?: boolean;
};
