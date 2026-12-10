import Link from "next/link";

import { SIGN_IN_PATH, SIGN_UP_PATH } from "@/modules/auth";
import { BrandMark } from "@/shared/ui/brand";
import { buttonVariants } from "@/shared/ui/button";

// Página de entrada pública. Quem já está logado usa /painel (o link "Entrar" leva até lá).
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
      <BrandMark className="size-10" />
      <h1 className="font-display text-3xl font-semibold tracking-tight">MeuFinanceiro</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Registre suas receitas e despesas e veja para onde vai o seu dinheiro a cada mês.
      </p>
      <div className="mt-3 flex gap-2">
        <Link href={SIGN_IN_PATH} className={buttonVariants({ className: "h-10 px-5" })}>
          Entrar
        </Link>
        <Link
          href={SIGN_UP_PATH}
          className={buttonVariants({ variant: "outline", className: "h-10 px-5" })}
        >
          Criar conta
        </Link>
      </div>
    </main>
  );
}
