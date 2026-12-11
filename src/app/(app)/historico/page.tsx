import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoonPage } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Histórico · MeuFinanceiro" };

export default function HistoryPage() {
  return (
    <ComingSoonPage
      title="Histórico"
      icon={CalendarRange}
      stage="Etapa 3"
      description="Aqui você vai consultar meses anteriores, comparar períodos e ver a evolução das despesas."
    />
  );
}
