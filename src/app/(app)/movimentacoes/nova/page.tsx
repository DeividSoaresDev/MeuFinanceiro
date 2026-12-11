import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoonPage } from "../../_components/coming-soon";

export const metadata: Metadata = { title: "Lançar · MeuFinanceiro" };

export default function NewTransactionPage() {
  return (
    <ComingSoonPage
      title="Lançar"
      icon={Plus}
      stage="Etapa 2"
      description="Aqui você vai registrar uma receita ou despesa: valor, descrição, categoria e data."
    />
  );
}
