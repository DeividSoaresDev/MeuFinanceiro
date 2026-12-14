import { useId, type ReactNode } from "react";
import { cn } from "cn";

/**
 * Superfície padrão do app: papel branco (ou tinta noturna), borda fina, sem sombra.
 * A sombra fica reservada para o que flutua (menus, tooltips, diálogos), o que mantém a
 * hierarquia de profundidade legível.
 */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  as: Tag = "section",
  headingLevel = 3,
}: {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "section" | "div" | "article";
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  // O título nomeia a seção: leitores de tela a anunciam como região ("Gastos por categoria").
  const headingId = useId();
  return (
    <Tag
      aria-labelledby={title ? headingId : undefined}
      // min-w-0: dentro de grid/flex, o painel não cresce até a largura mínima do conteúdo
      // (tabelas largas rolam dentro dele, não a página).
      className={cn("min-w-0 rounded-xl border bg-card text-card-foreground", className)}
    >
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
          <div className="grid gap-1">
            {title && (
              <Heading
                id={headingId}
                className="text-[0.9375rem] leading-6 font-semibold tracking-tight"
              >
                {title}
              </Heading>
            )}
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn("px-5 pt-4 pb-5 sm:px-6", bodyClassName)}>{children}</div>
    </Tag>
  );
}
