import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";

const ARROW =
  "inline-flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Navegação entre meses por links (funciona sem JavaScript e mantém o mês na URL).
 * `nextHref` nulo desabilita o avanço (ex.: não há mês seguinte a consultar).
 */
export function MonthNav({
  label,
  previousHref,
  previousLabel,
  nextHref,
  nextLabel,
  className,
}: {
  label: string;
  previousHref: string;
  previousLabel: string;
  nextHref: string | null;
  nextLabel: string;
  className?: string;
}) {
  return (
    <nav aria-label="Mês" className={cn("flex items-center gap-1", className)}>
      <Link href={previousHref} aria-label={`Mês anterior: ${previousLabel}`} className={ARROW}>
        <ChevronLeft className="size-4" aria-hidden />
      </Link>
      <p className="min-w-36 text-center text-sm font-medium" aria-live="polite">
        {label}
      </p>
      {nextHref ? (
        <Link href={nextHref} aria-label={`Próximo mês: ${nextLabel}`} className={ARROW}>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span aria-hidden className={cn(ARROW, "opacity-30 hover:bg-transparent")}>
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}
