import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/shared/ui/brand";
import { buttonVariants } from "@/shared/ui/button";

export const metadata: Metadata = { title: "Página não encontrada · MeuFinanceiro" };

// Também atende movimentações de outro usuário ou inexistentes (notFound() nas páginas): a
// mensagem não diz se o registro existe, só que não está disponível para esta conta.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
      <BrandMark className="size-10" />
      <h1 className="font-display text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        O endereço não existe ou não está disponível para a sua conta.
      </p>
      <Link href="/painel" className={buttonVariants({ className: "mt-3 h-10 px-5" })}>
        Ir para o painel
      </Link>
    </main>
  );
}
