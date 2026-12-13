"use client";

import Link from "next/link";

import { BrandMark } from "@/shared/ui/brand";
import { Button, buttonVariants } from "@/shared/ui/button";

// Erro inesperado numa página. Não mostra a mensagem do erro (em produção o Next já a oculta;
// em desenvolvimento poderia conter dados): só o código de referência dos logs do servidor.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main
      role="alert"
      className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center"
    >
      <BrandMark className="size-10" />
      <h1 className="font-display text-2xl font-semibold tracking-tight">Algo deu errado</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Não foi possível carregar esta página. Seus registros não foram alterados. Tente de novo em
        instantes.
      </p>
      {error.digest && (
        <p className="text-xs text-muted-foreground">Código de referência: {error.digest}</p>
      )}
      <div className="mt-3 flex gap-2">
        <Button className="h-10 px-5" onClick={() => reset()}>
          Tentar de novo
        </Button>
        <Link
          href="/painel"
          className={buttonVariants({ variant: "outline", className: "h-10 px-5" })}
        >
          Ir para o painel
        </Link>
      </div>
    </main>
  );
}
