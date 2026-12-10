"use client";

import { useId } from "react";

import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { Input } from "@/shared/ui/input";

import { requestPasswordResetAction } from "../application/actions";
import { passwordResetRequestSchema } from "../schemas";

import { FormStatus } from "./form-status";
import { useAuthForm } from "./use-auth-form";

export function ForgotPasswordForm() {
  const emailId = useId();
  const { form, onSubmit, pending, result } = useAuthForm({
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
