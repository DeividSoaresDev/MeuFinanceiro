"use client";

import { Pencil, Plus } from "lucide-react";
import { useId, useState, useTransition } from "react";

import type { ActionResult } from "@/shared/lib/action-result";
import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { MoneyInput } from "@/shared/ui/money-input";
import { useActionForm } from "@/shared/ui/use-action-form";

import { removeBudgetAction, setBudgetAction } from "../application/actions";
import { setBudgetSchema } from "../schemas";

/**
 * Definir, alterar ou remover o limite mensal de uma categoria. A mudança vale do mês atual em
 * diante; meses anteriores continuam com o limite que tinham.
 */
export function BudgetEditor({
  categoryId,
  categoryName,
  currentLimitText,
}: {
  categoryId: string;
  categoryName: string;
  /** Limite atual já no formato de digitação ("800,00"), ou null se não houver. */
  currentLimitText: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<ActionResult | null>(null);
  const [removing, startRemoving] = useTransition();
  const ids = { amount: useId() };

  const { form, onSubmit, pending, result, clearResult } = useActionForm({
    schema: setBudgetSchema,
    defaultValues: { categoryId, amount: currentLimitText ?? "" },
    action: (_validated, raw) => setBudgetAction(raw),
    onSuccess: () => setOpen(false),
  });
  const { errors } = form.formState;

  // Mensagem de sucesso aparece depois que o formulário fecha.
  const shown = notice ?? (result?.ok ? result : null);

  if (!open) {
    return (
      <div className="grid gap-2">
        {shown?.ok && shown.message && <FormStatus kind="success">{shown.message}</FormStatus>}
        {shown && !shown.ok && shown.formError && (
          <FormStatus kind="error">{shown.formError}</FormStatus>
        )}
        <Button
          type="button"
          variant="outline"
          className="h-10 justify-self-start px-3"
          aria-label={
            currentLimitText
              ? `Alterar limite de ${categoryName}`
              : `Definir limite de ${categoryName}`
          }
          onClick={() => {
            setNotice(null);
            clearResult();
            form.reset({ categoryId, amount: currentLimitText ?? "" });
            setOpen(true);
          }}
        >
          {currentLimitText ? <Pencil aria-hidden /> : <Plus aria-hidden />}
          {currentLimitText ? "Alterar limite" : "Definir limite"}
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid gap-3 rounded-lg bg-muted/40 p-3"
      aria-label={`Limite mensal de ${categoryName}`}
    >
      <FormField
        id={ids.amount}
        label="Limite mensal"
        error={errors.amount?.message}
        hint="Vale a partir deste mês. Os meses anteriores não mudam."
      >
        <MoneyInput
          id={ids.amount}
          defaultValue={currentLimitText ?? ""}
          invalid={Boolean(errors.amount)}
          aria-describedby={describedBy(ids.amount, { error: errors.amount?.message, hint: true })}
          onValueChange={(_value, text) => {
            form.setValue("amount", text, {
              shouldValidate: Boolean(errors.amount),
              shouldDirty: true,
            });
            if (result) clearResult();
          }}
        />
      </FormField>
      {result && !result.ok && result.formError && !errors.amount && (
        <FormStatus kind="error">{result.formError}</FormStatus>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10 px-4" disabled={pending || removing}>
          {pending ? "Salvando…" : "Salvar limite"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 px-4"
          disabled={pending || removing}
          onClick={() => setOpen(false)}
        >
          Cancelar
        </Button>
        {currentLimitText && (
          <Button
            type="button"
            variant="ghost"
            className="h-10 px-4 text-muted-foreground"
            disabled={pending || removing}
            onClick={() =>
              startRemoving(async () => {
                const outcome = await removeBudgetAction({ categoryId });
                setNotice(outcome);
                if (outcome.ok) setOpen(false);
              })
            }
          >
            {removing ? "Removendo…" : "Remover limite"}
          </Button>
        )}
      </div>
      {notice && !notice.ok && notice.formError && (
        <FormStatus kind="error">{notice.formError}</FormStatus>
      )}
    </form>
  );
}
