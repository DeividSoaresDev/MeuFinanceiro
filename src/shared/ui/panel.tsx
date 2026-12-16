import Link from "next/link";
import { useId, type ReactNode } from "react";
import { cn } from "cn";

/**
 * Seção do app. Duas formas:
 * - "card": superfície com borda fina, sem sombra (formulários, listas em telas de trabalho);
 * - "plain": sem caixa, só um fio no topo. É a forma padrão do painel: uma única superfície
 *   com caixa por tela (o Resultado do mês); o resto se organiza por tipografia e réguas.
 * Com `href`, o próprio título vira o link para a tela de detalhe (sem "Ver X →" à parte).
 * A sombra fica reservada para o que flutua (menus, tooltips, diálogos).
 */
export function Panel({
  title,
  href,
  description,
  action,
  children,
  className,
  bodyClassName,
  variant = "card",
  as: Tag = "section",
  headingLevel = 3,
}: {
  /** Nomeia a seção (região) para leitores de tela: só texto e elementos aria-hidden. */
  title?: ReactNode;
  /** Destino do título (a seção inteira em detalhe). */
  href?: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  variant?: "card" | "plain";
  as?: "section" | "div" | "article";
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  // O título nomeia a seção: leitores de tela a anunciam como região ("Gastos por categoria").
  const headingId = useId();
  const plain = variant === "plain";
  return (
    <Tag
      aria-labelledby={title ? headingId : undefined}
      // min-w-0: dentro de grid/flex, o painel não cresce até a largura mínima do conteúdo
      // (tabelas largas rolam dentro dele, não a página).
      className={cn(
        "min-w-0",
        plain ? "border-t pt-4" : "rounded-xl border bg-card text-card-foreground",
        className,
      )}
    >
      {(title || action) && (
        <header
          className={cn("flex items-baseline justify-between gap-4", !plain && "px-5 pt-5 sm:px-6")}
        >
          <div className="grid gap-1">
            {title && (
              <Heading id={headingId} className="text-base leading-6 font-semibold tracking-tight">
                {href ? (
                  <Link
                    href={href}
                    className="-mx-1 rounded-sm px-1 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </Heading>
            )}
            {description && (
              <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn(plain ? "pt-4" : "px-5 pt-4 pb-5 sm:px-6", bodyClassName)}>{children}</div>
    </Tag>
  );
}
