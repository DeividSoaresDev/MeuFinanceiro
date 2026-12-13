import { Target } from "lucide-react";
import Link from "next/link";

import type { BudgetOverview } from "@/modules/budgets";
import { buttonVariants } from "@/shared/ui/button";
import { UsageMeter } from "@/shared/ui/usage-meter";

const VISIBLE = 3;

/** Limites do mês no painel: as categorias que pedem atenção primeiro. */
export function BudgetHighlights({
  overview,
  planningHref,
}: {
  overview: BudgetOverview;
  planningHref: string;
}) {
  const limited = overview.lines.flatMap((line) =>
    line.limit === null ? [] : [{ ...line, limit: line.limit }],
  );

  if (limited.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          {overview.editable
            ? "Defina um limite mensal para as categorias que quer acompanhar e veja aqui quanto ainda pode gastar."
            : "Nenhuma categoria tinha limite neste mês."}
        </p>
        {overview.editable && (
          <Link
            href={planningHref}
            className={buttonVariants({ variant: "outline", className: "h-10 px-4" })}
          >
            <Target aria-hidden />
            Definir limites
          </Link>
        )}
      </div>
    );
  }

  const { summary } = overview;
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {summary.over > 0 || summary.warning > 0
          ? [
              summary.over > 0 &&
                `${summary.over} ${summary.over === 1 ? "categoria ultrapassou" : "categorias ultrapassaram"} o limite`,
              summary.warning > 0 &&
                `${summary.warning} ${summary.warning === 1 ? "está perto" : "estão perto"} do limite`,
            ]
              .filter(Boolean)
              .join(" e ") + "."
          : summary.limited === 1
            ? "A categoria com limite está dentro dele."
            : `As ${summary.limited} categorias com limite estão dentro dele.`}
      </p>
      <ul className="grid gap-4">
        {limited.slice(0, VISIBLE).map((line) => (
          <li key={line.categoryId}>
            <UsageMeter label={line.category.name} used={line.spent} limit={line.limit} />
          </li>
        ))}
      </ul>
      {limited.length > VISIBLE && (
        <p className="text-xs text-muted-foreground">
          Mais {limited.length - VISIBLE} no planejamento.
        </p>
      )}
    </div>
  );
}
