import { CircleX } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";

import { Label } from "./label";

/**
 * Rótulo + campo + dica/erro, com os ids de acessibilidade prontos. O campo (`children`) deve
 * usar `id={id}`, `aria-invalid` quando houver erro e `aria-describedby={describedBy(id, ...)}`.
 * Erro com ícone e texto (cor nunca é o único sinal).
 */
export function FormField({
  id,
  label,
  error,
  hint,
  optional,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id} className="flex items-baseline gap-1.5">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">opcional</span>}
      </Label>
      {children}
      {error ? (
        <p id={errorId(id)} className="flex items-center gap-1.5 text-xs text-destructive">
          <CircleX className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId(id)} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const errorId = (id: string) => `${id}-erro`;
const hintId = (id: string) => `${id}-dica`;

/** Valor de `aria-describedby` coerente com o que o FormField exibe. */
export function describedBy(id: string, options: { error?: string; hint?: boolean }) {
  if (options.error) return errorId(id);
  return options.hint ? hintId(id) : undefined;
}
