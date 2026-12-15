import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm, SIGN_IN_PATH } from "@/modules/auth";

import { AuthHeading } from "../../_components/auth-heading";

export const metadata: Metadata = { title: "Recuperar senha · MeuFinanceiro" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Recuperar senha">
        Informe o e-mail da conta. Enviaremos um link para você escolher uma nova senha.
      </AuthHeading>
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        <Link
          href={SIGN_IN_PATH}
          className="text-primary underline underline-offset-4 hover:decoration-2"
        >
          Voltar para entrar
        </Link>
      </p>
    </>
  );
}
