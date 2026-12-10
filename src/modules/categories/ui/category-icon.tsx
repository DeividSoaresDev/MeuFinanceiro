import {
  Baby,
  BriefcaseBusiness,
  Car,
  CircleEllipsis,
  Clapperboard,
  Coffee,
  Dumbbell,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  PawPrint,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { isCategoryIconKey, type CategoryIconKey } from "../domain/category-icons";

const ICONS: Record<CategoryIconKey, LucideIcon> = {
  food: UtensilsCrossed,
  groceries: ShoppingBasket,
  transport: Car,
  fuel: Fuel,
  housing: House,
  utilities: Zap,
  health: HeartPulse,
  fitness: Dumbbell,
  leisure: Clapperboard,
  travel: Plane,
  shopping: ShoppingBag,
  clothing: Shirt,
  subscriptions: Repeat,
  phone: Smartphone,
  education: GraduationCap,
  kids: Baby,
  pets: PawPrint,
  gifts: Gift,
  coffee: Coffee,
  salary: BriefcaseBusiness,
  "extra-income": Sparkles,
  services: Wrench,
  other: CircleEllipsis,
};

/**
 * Ícone de categoria: monocromático de propósito. Cores ficam reservadas para significado
 * (receita/despesa, alertas, séries de gráfico); categorias se distinguem pelo desenho e pelo nome.
 * Chave desconhecida (ex.: vinda de versão futura do banco) cai no ícone "outros".
 */
export function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = ICONS[isCategoryIconKey(icon) ? icon : "other"];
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
