import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * Estado vazio: uma orientação curta, em voz ativa ("Lance sua primeira despesa"), e a próxima
 * ação quando houver. Sem ícone decorativo: o texto basta.
 */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid justify-items-start gap-3 py-4", className)}>
      <div className="grid max-w-prose gap-1">
        <p className="text-sm font-medium">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
