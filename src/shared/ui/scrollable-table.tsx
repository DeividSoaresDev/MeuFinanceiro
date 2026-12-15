import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * Quadro com rolagem horizontal para tabelas largas no celular.
 * - Região nomeada e focável (tabIndex 0): quem usa teclado consegue rolar com as setas
 *   (WCAG 2.1.1; regra "scrollable-region-focusable" do axe), com anel de foco visível.
 * - `relative`: os textos sr-only (absolutos) da tabela ficam presos ao quadro; sem isso eles
 *   escapam do recorte e esticam a página inteira.
 */
export function ScrollableTable({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        "relative overflow-x-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </div>
  );
}
