import {
  ArrowLeftRight,
  BriefcaseBusiness,
  Clapperboard,
  Fuel,
  HeartPulse,
  House,
  PenTool,
  ShoppingBasket,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import type { DemoCategoryId } from "../_data/fictitious";

const ICONS: Record<DemoCategoryId, LucideIcon> = {
  food: ShoppingBasket,
  housing: House,
  transport: Fuel,
  health: HeartPulse,
  leisure: Clapperboard,
  salary: BriefcaseBusiness,
  extra: PenTool,
  transfer: ArrowLeftRight,
};

/**
 * Ícone de categoria: monocromático de propósito. Cores ficam reservadas para significado
 * (entrada/saída, alertas, séries de gráfico); categorias se distinguem pelo desenho e pelo nome.
 */
export function CategoryIcon({
  category,
  className,
}: {
  category: DemoCategoryId;
  className?: string;
}) {
  const Icon = ICONS[category];
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-[1.125rem]" strokeWidth={1.75} />
    </span>
  );
}
