import { cn } from "cn";

import { type Cents, formatMoney, formatMoneyParts } from "@/shared/lib/money";

/**
 * Forma única de exibir valores monetários no MeuFinanceiro.
 *
 * Tons:
 * - "neutral": tinta, com "−" quando negativo.
 * - "flow": movimentações — entradas em verde com "+", saídas em tinta com "−".
 * - "result": resultado do mês (receitas − despesas) — negativo em vermelho; positivo em tinta.
 *
 * A cor nunca é o único sinal: o sinal (+/−) sempre acompanha. Leitores de tela recebem o valor
 * completo ("-R$ 1.234,56"); a composição visual fica oculta para eles.
 */
export type MoneyTone = "neutral" | "flow" | "result";
export type MoneySize = "sm" | "md" | "lg" | "display";

const MINUS = "−"; // sinal de menos tipográfico (mesma largura do "+")

const sizeClasses: Record<MoneySize, { root: string; symbol: string; fraction: string }> = {
  sm: { root: "text-sm", symbol: "", fraction: "" },
  md: { root: "text-base", symbol: "", fraction: "" },
  lg: {
    root: "font-display text-2xl font-medium tracking-tight [font-optical-sizing:auto]",
    symbol: "mr-1 font-sans text-sm font-medium text-muted-foreground",
    fraction: "text-lg",
  },
  display: {
    root: "font-display text-[2.5rem] leading-none font-medium tracking-[-0.02em] sm:text-[3.5rem] [font-optical-sizing:auto]",
    symbol: "mr-1.5 self-start pt-[0.35em] font-sans text-base font-medium text-muted-foreground",
    fraction: "text-[0.5em] self-start pt-[0.18em] tracking-normal",
  },
};

export function Money({
  value,
  tone = "neutral",
  size = "md",
  currency = "BRL",
  className,
}: {
  value: Cents;
  tone?: MoneyTone;
  size?: MoneySize;
  currency?: string;
  className?: string;
}) {
  const parts = formatMoneyParts(value, currency);
  const isZero = parts.integer === "0" && /^0+$/.test(parts.fraction);
  const sign = parts.negative ? MINUS : tone === "flow" && !isZero ? "+" : "";

  const color =
    tone === "flow" && !parts.negative && !isZero
      ? "text-positive"
      : tone === "result" && parts.negative
        ? "text-negative"
        : undefined;

  const s = sizeClasses[size];
  const split = size === "lg" || size === "display";

  return (
    <span className={cn("whitespace-nowrap lining-nums tabular-nums", s.root, color, className)}>
      <span className="sr-only">{formatMoney(value, currency)}</span>
      <span aria-hidden className={cn(split && "inline-flex items-baseline")}>
        {split ? (
          <>
            {sign && <span className="mr-0.5">{sign}</span>}
            <span className={s.symbol}>{parts.currency}</span>
            <span>{parts.integer}</span>
            <span className={s.fraction}>
              {parts.decimal}
              {parts.fraction}
            </span>
          </>
        ) : (
          <>
            {sign}
            {parts.currency}
            {" "}
            {parts.integer}
            {parts.decimal}
            {parts.fraction}
          </>
        )}
      </span>
    </span>
  );
}
