import { cn } from "cn";

import { type Cents, percentOf, subtract } from "@/shared/lib/money";

const MINUS = "−"; // sinal de menos tipográfico

/**
 * Variação percentual curta em relação a um período de comparação: "+12% vs. nov.".
 * `goodWhen` diz se subir é bom (receitas, resultado) ou ruim (despesas). O sentido aparece pelo
 * sinal (+/−) e pela cor; leitores de tela recebem a frase completa.
 */
export function Trend({
  current,
  previous,
  goodWhen,
  comparisonLabel,
  shortLabel,
  className,
}: {
  current: Cents;
  previous: Cents;
  goodWhen: "up" | "down";
  /** Frase completa, lida por leitores de tela. Ex.: "o mesmo período de novembro". */
  comparisonLabel: string;
  /** Rótulo visível, curto. Ex.: "nov.". */
  shortLabel: string;
  className?: string;
}) {
  if (previous <= 0) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>
        Sem base de comparação<span className="sr-only"> com {comparisonLabel}</span>
      </span>
    );
  }

  const change = percentOf(subtract(current, previous), previous);
  const direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
  const good = direction !== "flat" && direction === goodWhen;
  const magnitude = Math.abs(change);
  const sign = direction === "up" ? "+" : direction === "down" ? MINUS : "";

  const spoken =
    direction === "flat"
      ? `Igual a ${comparisonLabel}`
      : `${magnitude}% ${direction === "up" ? "acima" : "abaixo"} de ${comparisonLabel}`;

  return (
    <span className={cn("text-xs whitespace-nowrap text-muted-foreground tabular-nums", className)}>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden>
        <span
          className={cn(
            "font-medium",
            direction === "flat" ? "text-foreground" : good ? "text-positive" : "text-negative",
          )}
        >
          {direction === "flat" ? "=" : `${sign}${magnitude}%`}
        </span>{" "}
        vs. {shortLabel}
      </span>
    </span>
  );
}
