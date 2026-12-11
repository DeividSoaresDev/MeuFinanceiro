import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { getAllCategories } from "@/modules/categories";
import { TransactionList, getTransactionList } from "@/modules/transactions";
import { todayInAppTimeZone } from "@/shared/lib/dates";
import { buttonVariants } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

export const metadata: Metadata = { title: "Movimentações · MeuFinanceiro" };

export default function TransactionsPage({ searchParams }: PageProps<"/movimentacoes">) {
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Movimentações</h1>
        <Link
          href="/movimentacoes/nova"
          className={buttonVariants({ className: "hidden h-10 px-4 md:inline-flex" })}
        >
          <Plus aria-hidden />
          Lançar
        </Link>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <TransactionsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function TransactionsContent({
  searchParams,
}: Pick<PageProps<"/movimentacoes">, "searchParams">) {
  const params = await searchParams;
  const [data, categories] = await Promise.all([getTransactionList(params), getAllCategories()]);
  return <TransactionList data={data} categories={categories} today={todayInAppTimeZone()} />;
}

function ListSkeleton() {
  return (
    <div className="grid gap-4" aria-hidden>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-20 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
