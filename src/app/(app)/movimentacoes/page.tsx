import { ListOrdered } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoonPage } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Movimentações · MeuFinanceiro" };

export default function TransactionsPage() {
  return (
    <ComingSoonPage
      title="Movimentações"
      icon={ListOrdered}
      stage="Etapa 2"
      description="Aqui você vai ver, buscar e filtrar suas receitas e despesas, além de editar ou excluir cada uma."
    />
  );
}
