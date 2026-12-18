"use server";

// Lançamento por voz: interpreta a frase dita e devolve um rascunho para o formulário. Não grava
// nada: quem salva é createTransactionAction, quando a pessoa toca em "Salvar".
// validar (Zod) → autorizar (requireUser) → domínio (parseSpokenEntry) → fallback opcional de IA.
import { z } from "zod";

import { requireUser } from "@/modules/auth";
import { getAllCategories } from "@/modules/categories";
import { AttemptLimiter } from "@/shared/lib/attempt-limiter";
import { todayInAppTimeZone } from "@/shared/lib/dates";
import { formatMoneyInput } from "@/shared/lib/money";

import { mergeSpokenGuess } from "../domain/merge-spoken-guess";
import { parseSpokenEntry } from "../domain/parse-spoken-entry";
import { SPOKEN_PHRASE_MAX_LENGTH, type SpokenDraftFields } from "../domain/spoken-draft";
import { guessSpokenEntry, isSpokenEntryAiEnabled } from "../infrastructure/spoken-entry-ai";

export type InterpretSpokenEntryResult =
  { ok: true; draft: SpokenDraftFields } | { ok: false; error: string };

const phraseSchema = z
  .string()
  .transform((text) =>
    text
      .replace(/\p{Cc}/gu, " ")
      .replace(/\s+/g, " ")
      .trim(),
  )
  .pipe(z.string().min(1).max(SPOKEN_PHRASE_MAX_LENGTH));

/**
 * Chamadas à IA por usuário. Memória do processo (como o limite de login): por instância da
 * Vercel, aproximado. Protege o custo: a frase só vai para a IA quando a função local não achou
 * valor ou categoria.
 */
const aiLimiter = new AttemptLimiter({ max: 20, windowMs: 60 * 60_000 });

export async function interpretSpokenEntry(input: unknown): Promise<InterpretSpokenEntryResult> {
  const parsed = phraseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Não entendi a frase. Tente de novo, com o valor e a categoria." };
  }
  const phrase = parsed.data;
  const user = await requireUser();

  const categories = (await getAllCategories()).filter((c) => !c.archived);
  let entry = parseSpokenEntry(phrase, categories, todayInAppTimeZone());

  if (
    entry.missing.length > 0 &&
    isSpokenEntryAiEnabled() &&
    aiLimiter.consume(user.id, Date.now()).allowed
  ) {
    const guess = await guessSpokenEntry(phrase, categories);
    if (guess) entry = mergeSpokenGuess(entry, guess, categories);
  }

  return {
    ok: true,
    draft: {
      phrase,
      kind: entry.kind,
      amount: entry.amountCents === null ? "" : formatMoneyInput(entry.amountCents),
      categoryId: entry.categoryId ?? "",
      occurredOn: entry.occurredOn,
      description: entry.description,
      missing: entry.missing,
      assumed: entry.assumed,
    },
  };
}
