import {
  CalendarRange,
  FlaskConical,
  LayoutDashboard,
  ListOrdered,
  Palette,
  SquarePen,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { Wordmark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

export const DEMO_SECTIONS: readonly { id: string; label: string; Icon: LucideIcon }[] = [
  { id: "painel", label: "Painel", Icon: LayoutDashboard },
  { id: "movimentacoes", label: "Movimentações", Icon: ListOrdered },
  { id: "planejamento", label: "Planejamento", Icon: CalendarRange },
  { id: "formulario", label: "Formulário", Icon: SquarePen },
  { id: "fundamentos", label: "Fundamentos", Icon: Palette },
];

/**
 * Estrutura do app aplicada à demonstração: barra lateral no computador; no celular, barra
 * superior e navegação de seções rolável. Os itens de navegação levam às seções desta página.
 */
export function DemoShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>

      {/* Barra lateral (computador) */}
      <aside className="hidden border-r bg-sidebar lg:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-8 px-4 py-6">
          <Wordmark className="px-2" />
          <nav aria-label="Seções da demonstração" className="grid gap-0.5">
            {DEMO_SECTIONS.map(({ id, label, Icon }) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-sidebar-foreground/80 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className="size-4 text-muted-foreground" aria-hidden />
                {label}
              </a>
            ))}
          </nav>
          <div className="mt-auto grid gap-3 px-2">
            <p className="text-xs leading-5 text-muted-foreground">
              Página de demonstração da identidade visual. Valores, nomes e instituições são
              fictícios.
            </p>
            <ThemeToggle className="w-fit" />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Barra superior (celular e tablet) */}
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-md lg:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Wordmark />
            <ThemeToggle />
          </div>
          <nav
            aria-label="Seções da demonstração"
            className="flex [scrollbar-width:none] gap-1 overflow-x-auto px-3 pb-2"
          >
            {DEMO_SECTIONS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                className="shrink-0 rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>

        <div
          role="note"
          className="flex items-center gap-2 border-b bg-accent px-4 py-2 text-xs text-accent-foreground sm:px-8"
        >
          <FlaskConical className="size-3.5 shrink-0" aria-hidden />
          <span>
            Demonstração da identidade visual. Todos os valores, nomes e instituições são fictícios
            e nada é salvo.
          </span>
        </div>

        <main
          id="conteudo"
          className="mx-auto grid max-w-[76rem] grid-cols-1 gap-16 px-4 py-8 sm:px-8 sm:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function SectionHeading({
  id,
  title,
  description,
  aside,
}: {
  id: string;
  title: string;
  description?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-1.5">
        <h2 id={id} className="scroll-mt-32 text-2xl font-semibold tracking-tight lg:scroll-mt-8">
          {title}
        </h2>
        {description && (
          <p className="max-w-[62ch] text-sm leading-6 text-muted-foreground">{description}</p>
        )}
      </div>
      {aside}
    </div>
  );
}
