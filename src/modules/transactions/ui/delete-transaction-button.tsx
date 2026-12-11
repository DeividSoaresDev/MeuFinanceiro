"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";

import { deleteTransactionAction } from "../application/actions";

/** Excluir com confirmação. A exclusão é definitiva; o histórico fica no audit_log. */
export function DeleteTransactionButton({
  id,
  summary,
  listHref = "/movimentacoes",
}: {
  id: string;
  /** Ex.: "Despesa de R$ 49,90 em 10/12/2026 (Alimentação)". */
  summary: string;
  listHref?: string;
}) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive" className="h-12 w-full px-4 sm:h-10 sm:w-auto">
          <Trash2 aria-hidden />
          Excluir movimentação
        </Button>
      }
      title="Excluir esta movimentação?"
      description={
        <>{summary}. A exclusão é definitiva e a movimentação deixa de entrar nos totais.</>
      }
      confirmLabel="Excluir"
      pendingLabel="Excluindo…"
      onConfirm={async () => {
        const result = await deleteTransactionAction(id);
        if (!result.ok) return result.formError ?? "Não foi possível excluir.";
        router.push(listHref);
      }}
    />
  );
}
