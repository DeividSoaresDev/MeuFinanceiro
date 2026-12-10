import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "cn";

import { type Cents, percentOf, subtract } from "@/shared/lib/money";

/**
 * Variação percentual em relação a um período de comparação.
 * `goodWhen` diz se subir é bom (receitas, resultado) ou ruim (despesas). O sentido aparece por
 * ícone e texto, além da cor.
 */
export function Trend({
  current,
  previous,
  goodWhen,
  comparisonLabel,
  className,
}: {
  current: Cents;
  previous: Cents;
  goodWhen: "up" | "down";
  /** Ex.: "o mesmo período de novembro". */
  comparisonLabel: string;
  className?: string;
}) {
  if (previous <= 0) {
    return (
      <p className={cn("text-xs text-muted-foreground", className)}>
        Sem base de comparação com {comparisonLabel}
      </p>
    );
  }

  const change = percentOf(subtract(current, previous), previous);
  const direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
  const good = direction !== "flat" && direction === goodWhen;
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;
  const magnitude = Math.abs(change);

  const text =
    direction === "flat"
      ? `Igual a ${comparisonLabel}`
      : `${magnitude}% ${direction === "up" ? "acima" : "abaixo"} de ${comparisonLabel}`;

  return (
    <p className={cn("flex items-start gap-1 text-xs text-muted-foreground", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-0.5 font-medium",
          direction === "flat" ? "text-muted-foreground" : good ? "text-positive" : "text-negative",
        )}
      >
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span>{text}</span>
    </p>
  );
}
