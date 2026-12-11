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
}: {
  mode: "create" | "edit";
  categories: readonly Category[];
  /** Ícone de cada categoria, renderizado no servidor (ver transaction-form-view.tsx). */
  categoryIcons: Readonly<Record<string, ReactNode>>;
  initial: TransactionFormInitial;
  today: IsoDate;
  listHref?: string;
}) {
  const router = useRouter();
  const ids = { amount: useId(), category: useId(), date: useId(), description: useId() };
  const [amountKey, setAmountKey] = useState(0);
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
      const { kind, occurredOn } = f.getValues();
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
    form.setValue("kind", next);
    const current = categories.find((c) => c.id === categoryId);
    if (current && current.kind !== next) form.setValue("categoryId", "");
    clearResult();
  };

  const setDate = (value: string) =>
    form.setValue("occurredOn", value, { shouldValidate: true, shouldDirty: true });

  const submitLabel = create ? (kind === "income" ? "Salvar receita" : "Salvar despesa") : "Salvar";

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid gap-6"
      aria-label={create ? "Lançar movimentação" : "Editar movimentação"}
    >
      <SegmentedControl label="Tipo" value={kind} options={KIND_OPTIONS} onChange={setKind} />

      <FormField id={ids.amount} label="Valor" error={errors.amount?.message}>
        <div ref={amountRef}>
          <MoneyInput
            key={amountKey}
            id={ids.amount}
            defaultValue={amountKey === 0 ? initial.amount : ""}
            invalid={Boolean(errors.amount)}
            aria-describedby={describedBy(ids.amount, { error: errors.amount?.message })}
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
        hint={
          <Link href="/categorias" className="underline underline-offset-4 hover:text-foreground">
            Gerenciar categorias
          </Link>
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
            describedBy={describedBy(ids.category, { error: errors.categoryId?.message })}
            onChange={(id) => form.setValue("categoryId", id, { shouldValidate: true })}
          />
        )}
      </FormField>

      <FormField id={ids.date} label="Data" error={errors.occurredOn?.message}>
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
            aria-describedby={describedBy(ids.date, { error: errors.occurredOn?.message })}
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
          <FormStatus kind="success">{`${result.message} Pronto para o próximo lançamento.`}</FormStatus>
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
