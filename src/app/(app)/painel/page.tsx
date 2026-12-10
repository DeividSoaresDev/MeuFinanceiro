import type { Metadata } from "next";
import { Suspense } from "react";

import { requireUser } from "@/modules/auth";
import { Skeleton } from "@/shared/ui/skeleton";

export const metadata: Metadata = { title: "Painel · MeuFinanceiro" };

// Marcador provisório: o painel real chega na etapa 7. Nenhum dado financeiro é exibido aqui.
export default function DashboardPage({ searchParams }: PageProps<"/painel">) {
  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Painel</h1>
      <Suspense fallback={<Skeleton className="h-5 w-3/4" />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DashboardContent({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  await requireUser();
  const passwordChanged = (await searchParams).senha === "alterada";
  return (
    <>
      {passwordChanged && (
        <p role="status" className="rounded-lg bg-positive-soft px-4 py-3 text-sm">
          Senha alterada.
        </p>
      )}
      <p className="text-muted-foreground">
        Você entrou na sua conta. O painel com contas, movimentações e saldos está em construção.
      </p>
    </>
  );
}
