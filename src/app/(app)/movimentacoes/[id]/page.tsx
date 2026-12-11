import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getAllCategories } from "@/modules/categories";
import {
  DeleteTransactionButton,
  TRANSACTION_KIND_LABEL,
  TransactionForm,
  getTransactionById,
} from "@/modules/transactions";
import { formatCalendarDate, todayInAppTimeZone } from "@/shared/lib/dates";
import { formatMoney, toDecimalString } from "@/shared/lib/money";
import { Skeleton } from "@/shared/ui/skeleton";

export const metadata: Metadata = { title: "Editar movimentação · MeuFinanceiro" };

export default function EditTransactionPage({ params }: PageProps<"/movimentacoes/[id]">) {
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Editar movimentação</h1>
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
        <EditTransactionContent params={params} />
      </Suspense>
    </div>
  );
}

async function EditTransactionContent({
  params,
}: Pick<PageProps<"/movimentacoes/[id]">, "params">) {
  const { id } = await params;
  const [transaction, categories] = await Promise.all([getTransactionById(id), getAllCategories()]);
  // Inexistente ou de outra pessoa (a RLS não devolve): a mesma resposta, sem revelar nada.
  if (!transaction) notFound();

  const category = categories.find((c) => c.id === transaction.categoryId);
  const summary = [
    `${TRANSACTION_KIND_LABEL[transaction.kind]} de ${formatMoney(transaction.amount)}`,
    `em ${formatCalendarDate(transaction.occurredOn)}`,
    category ? `(${category.name})` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid gap-8">
      <TransactionForm
        mode="edit"
        categories={categories}
        today={todayInAppTimeZone()}
        initial={{
          id: transaction.id,
          kind: transaction.kind,
          amount: toDecimalString(transaction.amount).replace(".", ","),
          categoryId: transaction.categoryId,
          occurredOn: transaction.occurredOn,
          description: transaction.description ?? "",
        }}
      />
      <div className="border-t pt-6">
        <DeleteTransactionButton id={transaction.id} summary={summary} />
      </div>
    </div>
  );
}
