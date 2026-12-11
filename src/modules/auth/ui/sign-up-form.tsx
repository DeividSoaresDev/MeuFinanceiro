"use client";

import { useId } from "react";

import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { Input } from "@/shared/ui/input";
import { useActionForm } from "@/shared/ui/use-action-form";

import { signUpAction } from "../application/actions";
import { DISPLAY_NAME_MAX_LENGTH, PASSWORD_MIN_LENGTH, signUpSchema } from "../schemas";

export function SignUpForm() {
  const ids = {
    displayName: useId(),
    email: useId(),
    password: useId(),
    passwordConfirmation: useId(),
  };
  const { form, onSubmit, pending, result } = useActionForm({
    schema: signUpSchema,
    defaultValues: { displayName: "", email: "", password: "", passwordConfirmation: "" },
    action: signUpAction,
  });
  const { errors } = form.formState;

  if (result?.ok && result.message) {
    return <FormStatus kind="success">{result.message}</FormStatus>;
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-5" aria-label="Criar conta">
      <FormField
        id={ids.displayName}
        label="Como quer ser chamado"
        optional
        error={errors.displayName?.message}
      >
        <Input
          id={ids.displayName}
          autoComplete="nickname"
          maxLength={DISPLAY_NAME_MAX_LENGTH}
          className="h-10"
          aria-invalid={errors.displayName ? true : undefined}
          aria-describedby={describedBy(ids.displayName, { error: errors.displayName?.message })}
          {...form.register("displayName")}
        />
      </FormField>

      <FormField id={ids.email} label="E-mail" error={errors.email?.message}>
        <Input
          id={ids.email}
          type="email"
          autoComplete="email"
          inputMode="email"
          className="h-10"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={describedBy(ids.email, { error: errors.email?.message })}
          {...form.register("email")}
        />
      </FormField>

      <FormField
        id={ids.password}
        label="Senha"
        error={errors.password?.message}
        hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres. Uma frase longa é mais fácil de lembrar.`}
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
        label="Repita a senha"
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
        {pending ? "Criando conta…" : "Criar conta"}
      </Button>
    </form>
  );
}
