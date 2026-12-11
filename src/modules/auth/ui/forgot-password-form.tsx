"use client";

import { useId } from "react";

import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { Input } from "@/shared/ui/input";
import { useActionForm } from "@/shared/ui/use-action-form";

import { requestPasswordResetAction } from "../application/actions";
import { passwordResetRequestSchema } from "../schemas";

export function ForgotPasswordForm() {
  const emailId = useId();
  const { form, onSubmit, pending, result } = useActionForm({
    schema: passwordResetRequestSchema,
    defaultValues: { email: "" },
    action: requestPasswordResetAction,
  });
  const error = form.formState.errors.email?.message;

  if (result?.ok && result.message) {
    return <FormStatus kind="success">{result.message}</FormStatus>;
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-5" aria-label="Recuperar senha">
      <FormField id={emailId} label="E-mail da conta" error={error}>
        <Input
          id={emailId}
          type="email"
          autoComplete="email"
          inputMode="email"
          className="h-10"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(emailId, { error })}
          {...form.register("email")}
        />
      </FormField>

      {result && !result.ok && result.formError && (
        <FormStatus kind="error">{result.formError}</FormStatus>
      )}

      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Enviando…" : "Enviar link"}
      </Button>
    </form>
  );
}
