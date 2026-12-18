"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "cn";

import type { Category } from "@/modules/categories";
import { addDays, type IsoDate } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { Input } from "@/shared/ui/input";
import { MoneyInput } from "@/shared/ui/money-input";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { useActionForm } from "@/shared/ui/use-action-form";

import { createTransactionAction, updateTransactionAction } from "../application/actions";
import type { TransactionKind } from "../domain/monthly-summary";
import { DESCRIPTION_MAX_LENGTH } from "../domain/transaction";
import { transactionFormSchema } from "../schemas";

import { CategoryPicker } from "./category-picker";

const KIND_OPTIONS = [
  {
    value: "expense",
    label: "Despesa",
    icon: <ArrowUpRight className="size-4" aria-hidden />,
  },
  {
    value: "income",
    label: "Receita",
    icon: <ArrowDownLeft className="size-4" aria-hidden />,
    selectedClassName: "text-positive",
  },
] as const;

/** Campos que a voz deixou vazios ou preencheu por suposição (destacados para conferir). */
export type VoiceHints = {
  missing: readonly string[];
  assumed: readonly string[];
};

type VoiceField = "kind" | "amount" | "categoryId" | "occurredOn";

const VOICE_HINT_TEXT: Record<"missing" | "assumed", Record<VoiceField, string>> = {
  missing: {
    kind: "",
    amount: "Não entendi o valor. Preencha.",
    categoryId: "Não entendi a categoria. Escolha uma.",
    occurredOn: "",
  },
  assumed: {
    kind: "Tipo suposto: confira se é despesa ou receita.",
    amount: "Valor sugerido: confira.",
    categoryId: "Categoria sugerida: confira.",
    occurredOn: "Data suposta (hoje): confira.",
  },
};

function voiceState(voice: VoiceHints | undefined, field: VoiceField) {
  if (voice?.missing.includes(field)) return "missing" as const;
  if (voice?.assumed.includes(field)) return "assumed" as const;
  return null;
}

const VOICE_FIELD_CLASS = {
  missing: "rounded-lg border border-dashed border-warning/70 bg-warning-soft p-3",
  assumed: "rounded-lg border border-primary/30 bg-note p-3",
} as const;

export type TransactionFormInitial = {
  id?: string;
  kind: TransactionKind;
  /** Texto do valor como a pessoa digita ("49,90"). */
  amount: string;
  categoryId: string;
  occurredOn: IsoDate;
  description: string;
};

/**
 * Lançamento rápido, pensado primeiro para o celular: tipo, valor (teclado numérico), categoria
 * em um toque, data com atalhos "Hoje"/"Ontem" e descrição opcional. Na criação, depois de
 * salvar, o formulário fica pronto para o próximo lançamento (mantém tipo e data).
 */
export function TransactionFormClient({
  mode,
  categories,
  categoryIcons,
  initial,
  today,
  listHref = "/movimentacoes",
  voice,
  successMessage,
  onCreated,
}: {
  mode: "create" | "edit";
  categories: readonly Category[];
  /** Ícone de cada categoria, renderizado no servidor (ver transaction-form-view.tsx). */
  categoryIcons: Readonly<Record<string, ReactNode>>;
  initial: TransactionFormInitial;
  today: IsoDate;
  listHref?: string;
  /** Lançamento por voz: destaca o que a voz deixou vazio ou supôs. */
  voice?: VoiceHints;
  /** Mensagem de sucesso própria (recebe os valores salvos, como digitados). */
  successMessage?: (values: TransactionFormInitial) => string;
  /** Depois de criar (antes de limpar o formulário para o próximo). */
  onCreated?: () => void;
}) {
  const router = useRouter();
  const ids = { amount: useId(), category: useId(), date: useId(), description: useId() };
  const [amountKey, setAmountKey] = useState(0);
  const [customSuccess, setCustomSuccess] = useState<string | null>(null);
  const amountRef = useRef<HTMLDivElement>(null);
  const yesterday = addDays(today, -1);

  const create = mode === "create";
  const { form, onSubmit, pending, result, clearResult } = useActionForm({
    schema: transactionFormSchema,
    defaultValues: {
      id: initial.id,
      kind: initial.kind,
      amount: initial.amount,
      categoryId: initial.categoryId,
      occurredOn: initial.occurredOn,
      description: initial.description,
    },
    // O servidor valida de novo com o schema estrito de cada operação. Envia o texto do valor
    // (o servidor converte); nunca o número já convertido.
    action: (_validated, raw) =>
      create ? createTransactionAction(raw) : updateTransactionAction(raw),
    onSuccess: (f) => {
      if (!create) {
        router.push(listHref);
        return;
      }
      const saved = f.getValues();
      setCustomSuccess(
        successMessage
          ? successMessage({
              kind: saved.kind as TransactionKind,
              amount: saved.amount,
              categoryId: saved.categoryId,
              occurredOn: saved.occurredOn as IsoDate,
              description: saved.description ?? "",
            })
          : null,
      );
      onCreated?.();
      const { kind, occurredOn } = saved;
      f.reset({ kind, amount: "", categoryId: "", occurredOn, description: "" });
      setAmountKey((k) => k + 1);
      requestAnimationFrame(() => amountRef.current?.querySelector("input")?.focus());
    },
  });
  const { errors } = form.formState;
  const kind = form.watch("kind") as TransactionKind;
  const categoryId = form.watch("categoryId") as string;
  const occurredOn = form.watch("occurredOn") as string;

  // Ativas do tipo escolhido; na edição, a categoria atual entra mesmo se arquivada.
  const options = categories.filter(
    (c) => c.kind === kind && (!c.archived || c.id === initial.categoryId),
  );

  const setKind = (next: TransactionKind) => {
    form.setValue("kind", next, { shouldDirty: true });
    const current = categories.find((c) => c.id === categoryId);
    if (current && current.kind !== next) form.setValue("categoryId", "");
    clearResult();
  };

  const setDate = (value: string) =>
    form.setValue("occurredOn", value, { shouldValidate: true, shouldDirty: true });

  const submitLabel = create ? (kind === "income" ? "Salvar receita" : "Salvar despesa") : "Salvar";

  // Destaque da voz: some quando a pessoa mexe no campo (o valor já é dela).
  const dirty = form.formState.dirtyFields as Partial<Record<VoiceField, unknown>>;
  const hint = (field: VoiceField) => {
    const state = dirty[field] ? null : voiceState(voice, field);
    return state ? { state, text: VOICE_HINT_TEXT[state][field] } : null;
  };
  const kindHint = hint("kind");
  const amountHint = hint("amount");
  const categoryHint = hint("categoryId");
  const dateHint = hint("occurredOn");

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid gap-6"
      aria-label={create ? "Lançar movimentação" : "Editar movimentação"}
    >
      {kindHint ? (
        <div className={cn("grid gap-2", VOICE_FIELD_CLASS[kindHint.state])}>
          <SegmentedControl label="Tipo" value={kind} options={KIND_OPTIONS} onChange={setKind} />
          <p className="text-xs text-muted-foreground">{kindHint.text}</p>
        </div>
      ) : (
        <SegmentedControl label="Tipo" value={kind} options={KIND_OPTIONS} onChange={setKind} />
      )}

      <FormField
        id={ids.amount}
        label="Valor"
        error={errors.amount?.message}
        hint={amountHint?.text}
        className={amountHint ? VOICE_FIELD_CLASS[amountHint.state] : undefined}
      >
        <div ref={amountRef}>
          <MoneyInput
            key={amountKey}
            id={ids.amount}
            defaultValue={amountKey === 0 ? initial.amount : ""}
            invalid={Boolean(errors.amount)}
            aria-describedby={describedBy(ids.amount, {
              error: errors.amount?.message,
              hint: Boolean(amountHint),
            })}
            onValueChange={(_value, text) => {
              form.setValue("amount", text, {
                shouldValidate: Boolean(errors.amount),
                shouldDirty: true,
              });
              if (result) clearResult();
            }}
            className="h-14 text-2xl [&_input]:text-2xl [&_input]:font-medium sm:[&_input]:text-2xl"
          />
        </div>
      </FormField>

      <FormField
        id={ids.category}
        label="Categoria"
        error={errors.categoryId?.message}
        className={categoryHint ? VOICE_FIELD_CLASS[categoryHint.state] : undefined}
        hint={
          <>
            {categoryHint && <span className="mr-2">{categoryHint.text}</span>}
            <Link href="/categorias" className="underline underline-offset-4 hover:text-foreground">
              Gerenciar categorias
            </Link>
          </>
        }
      >
        {options.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">
            Nenhuma categoria ativa deste tipo.{" "}
            <Link href="/categorias" className="text-primary underline underline-offset-4">
              Criar categoria
            </Link>
          </p>
        ) : (
          <CategoryPicker
            id={ids.category}
            categories={options}
            icons={categoryIcons}
            value={categoryId}
            invalid={Boolean(errors.categoryId)}
            describedBy={describedBy(ids.category, {
              error: errors.categoryId?.message,
              hint: Boolean(categoryHint),
            })}
            onChange={(id) =>
              form.setValue("categoryId", id, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}
      </FormField>

      <FormField
        id={ids.date}
        label="Data"
        error={errors.occurredOn?.message}
        hint={dateHint?.text}
        className={dateHint ? VOICE_FIELD_CLASS[dateHint.state] : undefined}
      >
        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: today, label: "Hoje" },
            { value: yesterday, label: "Ontem" },
          ].map((shortcut) => (
            <button
              key={shortcut.label}
              type="button"
              aria-pressed={occurredOn === shortcut.value}
              onClick={() => setDate(shortcut.value)}
              className={cn(
                "h-11 rounded-full border px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9",
                occurredOn === shortcut.value
                  ? "border-primary bg-accent font-medium text-accent-foreground"
                  : "hover:bg-muted",
              )}
            >
              {shortcut.label}
            </button>
          ))}
          <Input
            id={ids.date}
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            className="h-11 w-auto min-w-40 sm:h-9"
            aria-invalid={errors.occurredOn ? true : undefined}
            aria-describedby={describedBy(ids.date, {
              error: errors.occurredOn?.message,
              hint: Boolean(dateHint),
            })}
            {...form.register("occurredOn")}
          />
        </div>
      </FormField>

      <FormField
        id={ids.description}
        label="Descrição"
        optional
        error={errors.description?.message}
      >
        <Input
          id={ids.description}
          autoComplete="off"
          enterKeyHint="done"
          maxLength={DESCRIPTION_MAX_LENGTH + 20}
          placeholder={kind === "income" ? "Ex.: salário de dezembro" : "Ex.: mercado do bairro"}
          className="h-11 sm:h-10"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy(ids.description, { error: errors.description?.message })}
          {...form.register("description")}
        />
      </FormField>

      <div aria-live="polite" className="empty:hidden">
        {result && !result.ok && result.formError && (
          <FormStatus kind="error">{result.formError}</FormStatus>
        )}
        {result?.ok && result.message && create && (
          <FormStatus kind="success">
            {customSuccess ?? `${result.message} Pronto para o próximo lançamento.`}
          </FormStatus>
        )}
      </div>

      <div className="grid gap-2 sm:flex sm:justify-end">
        {create && result?.ok && (
          <Link
            href={listHref}
            className="inline-flex h-12 items-center justify-center rounded-lg border px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:h-10"
          >
            Ver movimentações
          </Link>
        )}
        {!create && (
          <Button
            type="button"
            variant="outline"
            className="h-12 px-4 sm:h-10"
            onClick={() => router.push(listHref)}
          >
            Cancelar
          </Button>
        )}
        <Button type="submit" className="h-12 px-6 text-base sm:h-10 sm:text-sm" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
