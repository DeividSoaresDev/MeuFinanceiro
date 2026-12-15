import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LINK_INVALID, SIGN_UP_PATH, SignInForm } from "@/modules/auth";

import { AuthHeading } from "../../_components/auth-heading";

export const metadata: Metadata = { title: "Entrar · MeuFinanceiro" };

export default function SignInPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <>
      <AuthHeading title="Entrar">Que bom ter você de volta. Seu mês está esperando.</AuthHeading>
      {/* searchParams só existe por requisição: o formulário entra por trás do Suspense. */}
      <Suspense fallback={<SignInForm />}>
        <SignInWithParams searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link
          href={SIGN_UP_PATH}
          className="text-primary underline underline-offset-4 hover:decoration-2"
        >
          Criar conta
        </Link>
      </p>
    </>
  );
}

async function SignInWithParams({ searchParams }: Pick<PageProps<"/entrar">, "searchParams">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const linkInvalid = params.erro === "link-invalido";

  return (
    <>
      {linkInvalid && (
        <p
          role="alert"
          className="mb-5 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          {LINK_INVALID}
        </p>
      )}
      {/* `next` é validado no servidor (safeRedirectPath) antes de qualquer redirecionamento. */}
      <SignInForm next={next} />
    </>
  );
}
