"use client";

import Link from "next/link";
import { useId } from "react";

import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { Input } from "@/shared/ui/input";
import { useActionForm } from "@/shared/ui/use-action-form";

import { signInAction } from "../application/actions";
import { FORGOT_PASSWORD_PATH } from "../domain/route-access";
import { signInSchema } from "../schemas";

export function SignInForm({ next }: { next?: string }) {
  const ids = { email: useId(), password: useId() };
  const { form, onSubmit, pending, result } = useActionForm({
    schema: signInSchema,
    defaultValues: { email: "", password: "", next },
    action: signInAction,
  });
  const { errors } = form.formState;

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-5" aria-label="Entrar">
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

      <FormField id={ids.password} label="Senha" error={errors.password?.message}>
        <Input
          id={ids.password}
          type="password"
          autoComplete="current-password"
          className="h-10"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={describedBy(ids.password, { error: errors.password?.message })}
          {...form.register("password")}
        />
      </FormField>

      {result && !result.ok && result.formError && (
        <FormStatus kind="error">{result.formError}</FormStatus>
      )}

      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>

      <Link
        href={FORGOT_PASSWORD_PATH}
        className="justify-self-center rounded-sm text-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        Esqueci minha senha
      </Link>
    </form>
  );
}
