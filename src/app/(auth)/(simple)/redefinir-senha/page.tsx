import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm, requireUser } from "@/modules/auth";

import { AuthHeading } from "../../_components/auth-heading";

export const metadata: Metadata = { title: "Nova senha · MeuFinanceiro" };

// Chega-se aqui pelo link de recuperação (que cria a sessão) ou logado. Sem sessão → /entrar.
export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="Escolha uma nova senha" />
      <Suspense fallback={null}>
        <AuthenticatedForm />
      </Suspense>
    </>
  );
}

async function AuthenticatedForm() {
  await requireUser();
  return <ResetPasswordForm />;
}
