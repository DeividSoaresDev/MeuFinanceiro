import { Tags } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoonPage } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Categorias · MeuFinanceiro" };

export default function CategoriesPage() {
  return (
    <ComingSoonPage
      title="Categorias"
      icon={Tags}
      stage="Etapa 2"
      description="Aqui você vai criar, editar, reordenar e arquivar as categorias de receitas e despesas."
    />
  );
}
