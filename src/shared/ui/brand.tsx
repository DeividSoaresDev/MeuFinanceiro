import { cn } from "cn";

// Roseta de gravura (hipotrocoide) — a marca do MeuFinanceiro, da mesma família da gravura
// guilhochê da cédula. Calculada uma vez; determinística.
const MARK_PATH = (() => {
  const R = 10;
  const r = 3;
  const k = 7.4;
  const steps = 480;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * 3;
    const x = 12 + (R - r) * Math.cos(t) + k * Math.cos(((R - r) / r) * t) * 0.62;
    const y = 12 + (R - r) * Math.sin(t) - k * Math.sin(((R - r) / r) * t) * 0.62;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d;
})();

/**
 * `hairline`: traço de 1px em qualquer tamanho (para a roseta grande, de fundo); o caminho tem
 * comprimento normalizado (pathLength=1), o que permite desenhá-lo com `animate-engrave`.
 */
export function BrandMark({
  className,
  hairline = false,
}: {
  className?: string;
  hairline?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
      className={cn("text-primary", className)}
    >
      <path
        d={MARK_PATH}
        fill="none"
        stroke="currentColor"
        strokeWidth={hairline ? 1 : 0.9}
        {...(hairline && { vectorEffect: "non-scaling-stroke", pathLength: 1 })}
      />
    </svg>
  );
}

/** `compact`: em telas muito estreitas, só o símbolo (o texto segue para leitores de tela). */
export function Wordmark({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BrandMark className="size-6 shrink-0" />
      <span
        className={cn(
          "font-display text-[1.1875rem] font-semibold tracking-[-0.01em]",
          compact && "max-[23.75rem]:sr-only",
        )}
      >
        MeuFinanceiro
      </span>
    </span>
  );
}
