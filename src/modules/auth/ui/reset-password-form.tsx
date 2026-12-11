"use client";

import { useId } from "react";

import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { Input } from "@/shared/ui/input";
import { useActionForm } from "@/shared/ui/use-action-form";

import { updatePasswordAction } from "../application/actions";
import { PASSWORD_MIN_LENGTH, passwordUpdateSchema } from "../schemas";

export function ResetPasswordForm() {
  const ids = { password: useId(), passwordConfirmation: useId() };
  const { form, onSubmit, pending, result } = useActionForm({
    schema: passwordUpdateSchema,
    defaultValues: { password: "", passwordConfirmation: "" },
    action: updatePasswordAction,
  });
  const { errors } = form.formState;

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-5" aria-label="Nova senha">
      <FormField
        id={ids.password}
        label="Nova senha"
        error={errors.password?.message}
        hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`}
      >
        <Input
          id={ids.password}
          type="password"
          autoComplete="new-password"
          className="h-10"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={describedBy(ids.password, {
            error: errors.password?.message,
            hint: true,
          })}
          {...form.register("password")}
        />
      </FormField>

      <FormField
        id={ids.passwordConfirmation}
        label="Repita a nova senha"
        error={errors.passwordConfirmation?.message}
      >
        <Input
          id={ids.passwordConfirmation}
          type="password"
          autoComplete="new-password"
          className="h-10"
          aria-invalid={errors.passwordConfirmation ? true : undefined}
          aria-describedby={describedBy(ids.passwordConfirmation, {
            error: errors.passwordConfirmation?.message,
          })}
          {...form.register("passwordConfirmation")}
        />
      </FormField>

      {result && !result.ok && result.formError && (
        <FormStatus kind="error">{result.formError}</FormStatus>
      )}

      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}
