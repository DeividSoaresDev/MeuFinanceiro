import Link from "next/link";

import type { BudgetOverview } from "@/modules/budgets";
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
    return overview.editable ? (
      <p className="max-w-prose text-sm text-muted-foreground">
        <Link
          href={planningHref}
          className="font-medium text-foreground underline underline-offset-4 hover:decoration-2"
        >
          Defina um limite
        </Link>{" "}
        para as categorias que quer acompanhar.
      </p>
    ) : (
      <p className="text-sm text-muted-foreground">Nenhuma categoria tinha limite neste mês.</p>
    );
  }

  const { summary } = overview;
  // Cada linha já diz o próprio estado: o resumo só aparece quando há linhas escondidas.
  const attention = (summary.over > 0 || summary.warning > 0) && limited.length > VISIBLE;
  return (
    <div className="grid gap-5">
      {attention && (
        <p className="text-sm text-muted-foreground">
          {[
            summary.over > 0 &&
              `${summary.over} ${summary.over === 1 ? "categoria ultrapassou" : "categorias ultrapassaram"} o limite`,
            summary.warning > 0 &&
              `${summary.warning} ${summary.warning === 1 ? "está perto" : "estão perto"} do limite`,
          ]
            .filter(Boolean)
            .join(" e ") + "."}
        </p>
      )}
      <ul className="grid gap-5">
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
