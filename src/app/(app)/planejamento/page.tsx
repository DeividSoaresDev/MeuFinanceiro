import { Target } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoonPage } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Planejamento · MeuFinanceiro" };

export default function PlanningPage() {
  return (
    <ComingSoonPage
      title="Planejamento"
      icon={Target}
      stage="Etapa 3"
      description="Aqui você vai definir um limite mensal para cada categoria de despesa e acompanhar o limite restante do orçamento."
    />
  );
}
