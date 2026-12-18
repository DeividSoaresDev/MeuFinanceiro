import type { Metadata } from "next";
import { Suspense } from "react";

import { getAllCategories } from "@/modules/categories";
import { TransactionForm, VoiceEntryButton } from "@/modules/transactions";
import { todayInAppTimeZone } from "@/shared/lib/dates";
import { Skeleton } from "@/shared/ui/skeleton";

export const metadata: Metadata = { title: "Lançar · MeuFinanceiro" };

export default function NewTransactionPage({ searchParams }: PageProps<"/movimentacoes/nova">) {
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Lançar</h1>
        <VoiceEntryButton variant="page" />
      </div>
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
        <NewTransactionContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewTransactionContent({
  searchParams,
}: Pick<PageProps<"/movimentacoes/nova">, "searchParams">) {
  const [categories, params] = await Promise.all([getAllCategories(), searchParams]);
  const today = todayInAppTimeZone();
  return (
    <TransactionForm
      mode="create"
      categories={categories}
      today={today}
      initial={{
        kind: params.tipo === "receita" ? "income" : "expense",
        amount: "",
        categoryId: "",
        occurredOn: today,
        description: "",
      }}
    />
  );
}
