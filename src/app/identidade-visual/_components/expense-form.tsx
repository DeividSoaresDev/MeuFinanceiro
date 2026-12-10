"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { type FormEvent, type ReactNode, useId, useState } from "react";

import { type Cents } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Money } from "@/shared/ui/money";
import { MoneyInput } from "@/shared/ui/money-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Switch } from "@/shared/ui/switch";

import { DEMO_ACCOUNTS, DEMO_CATEGORIES, type DemoCategoryId } from "../_data/fictitious";

type Errors = Partial<Record<"description" | "amount" | "category", string>>;

const EXPENSE_CATEGORIES: DemoCategoryId[] = ["food", "housing", "transport", "health", "leisure"];

/**
 * Formulário de despesa (demonstração). Valida de verdade, com as mesmas regras de leitura de
 * valor do projeto, mas não salva nada.
 */
export function ExpenseForm() {
  const ids = {
    description: useId(),
    amount: useId(),
    date: useId(),
    category: useId(),
    account: useId(),
    notes: useId(),
    paid: useId(),
  };
  const [amount, setAmount] = useState<Cents | null>(null);
  const [amountText, setAmountText] = useState("");
  const [category, setCategory] = useState<string>("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState<{ description: string; amount: Cents } | null>(null);
  // O campo de valor guarda o próprio texto; trocar a chave o recria vazio ao limpar.
  const [resetKey, setResetKey] = useState(0);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = String(form.get("description") ?? "").trim();
    const next: Errors = {};
    if (description === "") next.description = "Informe uma descrição.";
    if (amountText.trim() === "") next.amount = "Informe o valor.";
    else if (amount === null) next.amount = "Valor inválido. Use o formato 1.234,56.";
    else if (amount <= 0) next.amount = "O valor deve ser maior que zero.";
    if (category === "") next.category = "Escolha uma categoria.";
    setErrors(next);
    setSubmitted(
      Object.keys(next).length === 0 && amount !== null ? { description, amount } : null,
    );
  }

  function handleReset() {
    setAmount(null);
    setAmountText("");
    setCategory("");
    setErrors({});
    setSubmitted(null);
    setResetKey((k) => k + 1);
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      onReset={handleReset}
      className="grid gap-5"
      aria-label="Nova despesa (demonstração)"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id={ids.description}
          label="Descrição"
          error={errors.description}
          className="sm:col-span-2"
        >
          <Input
            id={ids.description}
            name="description"
            placeholder="Ex.: Supermercado"
            autoComplete="off"
            className="h-10"
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? `${ids.description}-erro` : undefined}
          />
        </Field>

        <Field id={ids.amount} label="Valor" error={errors.amount}>
          <MoneyInput
            key={resetKey}
            id={ids.amount}
            name="amount"
            invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? `${ids.amount}-erro` : `${ids.amount}-dica`}
            onValueChange={(value, text) => {
              setAmount(value);
              setAmountText(text);
            }}
          />
          {!errors.amount && (
            <p id={`${ids.amount}-dica`} className="text-xs text-muted-foreground">
              {amount !== null && amount > 0 ? (
                <>
                  Será registrado como{" "}
                  <Money value={amount} size="sm" className="text-foreground" />
                </>
              ) : (
                "Use vírgula para os centavos."
              )}
            </p>
          )}
        </Field>

        <Field id={ids.date} label="Data da despesa">
          <Input id={ids.date} name="date" type="date" defaultValue="2026-12-09" className="h-10" />
        </Field>

        <Field id={ids.category} label="Categoria" error={errors.category}>
          <Select value={category} onValueChange={setCategory} name="category">
            <SelectTrigger
              id={ids.category}
              className="h-10 w-full"
              aria-invalid={errors.category ? true : undefined}
              aria-describedby={errors.category ? `${ids.category}-erro` : undefined}
            >
              <SelectValue placeholder="Escolha uma categoria" />
            </SelectTrigger>
            <SelectContent>
              {EXPENSE_CATEGORIES.map((id) => (
                <SelectItem key={id} value={id}>
                  {DEMO_CATEGORIES[id]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field id={ids.account} label="Conta">
          <Select defaultValue="checking" name="account">
            <SelectTrigger id={ids.account} className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEMO_ACCOUNTS.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field id={ids.notes} label="Observações" optional className="sm:col-span-2">
          <textarea
            id={ids.notes}
            name="notes"
            rows={3}
            placeholder="Opcional"
            className="w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 sm:text-sm"
          />
        </Field>

        <div className="flex items-center justify-between gap-4 rounded-lg border bg-background px-4 py-3 sm:col-span-2">
          <div className="grid gap-0.5">
            <Label htmlFor={ids.paid}>Já foi paga</Label>
            <p className="text-xs text-muted-foreground">
              Desligado, a despesa fica pendente e aparece em próximas contas.
            </p>
          </div>
          <Switch id={ids.paid} name="paid" defaultChecked />
        </div>
      </div>

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <CircleX className="size-4" aria-hidden />
          Corrija os campos destacados para continuar.
        </p>
      )}
      {submitted && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg bg-positive-soft px-4 py-3 text-sm"
        >
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
          <span>
            Formulário válido: {submitted.description}, <Money value={submitted.amount} size="sm" />
            . Nesta demonstração, nada foi salvo.
          </span>
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="reset" variant="ghost" className="h-10 px-4">
          Limpar
        </Button>
        <Button type="submit" className="h-10 px-5">
          Salvar despesa
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  optional,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`grid content-start gap-2 ${className ?? ""}`}>
      <Label htmlFor={id} className="flex items-baseline gap-1.5">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">opcional</span>}
      </Label>
      {children}
      {error && (
        <p id={`${id}-erro`} className="flex items-center gap-1.5 text-xs text-destructive">
          <CircleX className="size-3.5" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
