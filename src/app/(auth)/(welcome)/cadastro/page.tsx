import type { Metadata } from "next";
import Link from "next/link";

import { SIGN_IN_PATH, SignUpForm } from "@/modules/auth";

import { AuthHeading } from "../../_components/auth-heading";

export const metadata: Metadata = { title: "Criar conta · MeuFinanceiro" };

export default function SignUpPage() {
  return (
    <>
      <AuthHeading title="Criar conta">
        Comece em poucos passos. Enviaremos um link de confirmação para o seu e-mail.
      </AuthHeading>
      <SignUpForm />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link
          href={SIGN_IN_PATH}
          className="text-primary underline underline-offset-4 hover:decoration-2"
        >
          Entrar
        </Link>
      </p>
    </>
  );
}
