"use client";

// Lançar (criação): o formulário de sempre e, quando há um rascunho da voz, "Você disse: …" com
// os campos preenchidos para conferir. Nada é salvo sem tocar em "Salvar"
// (createTransactionAction, o mesmo do lançamento manual).
import { useEffect, useRef, type ReactNode } from "react";

import type { Category } from "@/modules/categories";
import type { IsoDate } from "@/shared/lib/dates";
import { formatMoney, parseMoney } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";

import { TRANSACTION_KIND_LABEL } from "../domain/transaction";

import { clearSpokenDraft, markSpokenDraftSaved, useSpokenDraft } from "./spoken-draft-store";
import { TransactionFormClient, type TransactionFormInitial } from "./transaction-form";

/** "Despesa de R$ 35,00 em Mercado lançada." */
export function spokenSuccessMessage(
  values: TransactionFormInitial,
  categories: readonly Category[],
): string {
  const amount = parseMoney(values.amount);
  const category = categories.find((c) => c.id === values.categoryId);
  const parts = [TRANSACTION_KIND_LABEL[values.kind]];
  if (amount !== null) parts.push(`de ${formatMoney(amount)}`);
  if (category) parts.push(`em ${category.name}`);
  return `${parts.join(" ")} lançada.`;
}

export function NewTransactionForm({
  categories,
  categoryIcons,
  initial,
  today,
  listHref,
}: {
  categories: readonly Category[];
  categoryIcons: Readonly<Record<string, ReactNode>>;
  initial: TransactionFormInitial;
  today: IsoDate;
  listHref?: string;
}) {
  const draft = useSpokenDraft();
  const pending = draft && !draft.saved ? draft : null;
  const noteRef = useRef<HTMLElement>(null);

  // Rascunho novo: leva o foco para "Você disse" (leitores de tela ouvem a frase e o pedido de
  // conferência; o teclado segue dali para o formulário).
  useEffect(() => {
    if (pending) noteRef.current?.focus();
  }, [pending?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const formInitial: TransactionFormInitial = pending
    ? {
        kind: pending.kind,
        amount: pending.amount,
        categoryId: pending.categoryId,
        occurredOn: pending.occurredOn,
        description: pending.description,
      }
    : initial;

  return (
    <div className="grid gap-6">
      {pending && (
        <section
          ref={noteRef}
          tabIndex={-1}
          aria-label="Lançamento por voz"
          className="grid gap-2 rounded-lg border-l-2 border-primary bg-note px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <p className="text-xs font-medium text-muted-foreground">Você disse:</p>
          <p className="text-base">“{pending.phrase}”</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {pending.missing.length > 0
                ? "Complete os campos destacados e toque em “Salvar”."
                : "Confira os campos e toque em “Salvar”."}
            </p>
            <Button
              type="button"
              variant="ghost"
              className="-mr-2 h-11 px-3 text-muted-foreground"
              onClick={clearSpokenDraft}
            >
              Descartar
            </Button>
          </div>
        </section>
      )}
      <TransactionFormClient
        // Cada frase recomeça o formulário; depois de salvar, ele continua o mesmo.
        key={draft?.id ?? "manual"}
        mode="create"
        categories={categories}
        categoryIcons={categoryIcons}
        initial={formInitial}
        today={today}
        listHref={listHref}
        voice={pending ? { missing: pending.missing, assumed: pending.assumed } : undefined}
        successMessage={pending ? (values) => spokenSuccessMessage(values, categories) : undefined}
        onCreated={pending ? markSpokenDraftSaved : undefined}
      />
    </div>
  );
}
