"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "cn";

type NavItem = { href: string; label: string };

export const NEW_TRANSACTION_PATH = "/movimentacoes/nova";

const DASHBOARD: NavItem = { href: "/painel", label: "Painel" };
const TRANSACTIONS: NavItem = { href: "/movimentacoes", label: "Movimentações" };
const PLANNING: NavItem = { href: "/planejamento", label: "Planejamento" };
const HISTORY: NavItem = { href: "/historico", label: "Histórico" };
const CATEGORIES: NavItem = { href: "/categorias", label: "Categorias" };

/** Ação principal: mesmo nome em todo o fluxo (menu, página e estados vazios). */
const NEW_TRANSACTION_LABEL = "Lançar";

/** Item ativo: a própria rota ou uma sub-rota (exceto "Lançar", que tem botão próprio). */
function isActive(pathname: string, href: string): boolean {
  if (pathname === NEW_TRANSACTION_PATH) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Com Cache Components, ler a rota atual (usePathname) numa rota dinâmica exige <Suspense>.
 * Enquanto a rota não é conhecida, a navegação aparece igual, só sem o item ativo.
 */
function withPathname<P extends object>(View: (props: P & { pathname: string }) => ReactNode) {
  function WithPathname(props: P) {
    return <View {...props} pathname={usePathname()} />;
  }
  return function Navigation(props: P) {
    return (
      <Suspense fallback={<View {...props} pathname="" />}>
        <WithPathname {...props} />
      </Suspense>
    );
  };
}

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRIMARY_ACTION =
  "inline-flex items-center justify-center rounded-md border border-primary bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Navegação lateral (computador): só texto, com um fio verde no item ativo. */
type NavProps = { className?: string };
/** "Lançar por voz" (VoiceEntryButton), montado pelo layout ao lado de "Lançar". */
type ActionNavProps = NavProps & { voiceEntry?: ReactNode };

export const SideNav = withPathname<ActionNavProps>(SideNavView);

function SideNavView({ className, voiceEntry, pathname }: ActionNavProps & { pathname: string }) {
  return (
    <nav aria-label="Principal" className={cn("grid gap-0.5", className)}>
      <Link
        href={NEW_TRANSACTION_PATH}
        aria-current={pathname === NEW_TRANSACTION_PATH ? "page" : undefined}
        className={cn(PRIMARY_ACTION, "h-10 px-4", !voiceEntry && "mb-6")}
      >
        {NEW_TRANSACTION_LABEL}
      </Link>
      {voiceEntry && <div className="mt-2 mb-6 grid">{voiceEntry}</div>}
      {[DASHBOARD, TRANSACTIONS, PLANNING, HISTORY, CATEGORIES].map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-10 items-center rounded-sm pl-4 text-sm text-muted-foreground transition-colors hover:text-foreground",
              FOCUS,
              active &&
                "font-medium text-foreground before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Navegação inferior (celular): texto, fio no item ativo e "Lançar" no centro. */
export const BottomNav = withPathname<ActionNavProps>(BottomNavView);

function BottomNavView({ className, voiceEntry, pathname }: ActionNavProps & { pathname: string }) {
  const left = [DASHBOARD, TRANSACTIONS];
  const right = [PLANNING, HISTORY];

  const item = ({ href, label }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-w-0 flex-1 items-center justify-center rounded-sm px-0.5 text-2xs text-muted-foreground",
          FOCUS,
          active &&
            "font-medium text-foreground before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:rounded-full before:bg-primary",
        )}
      >
        <span className="max-w-full truncate">{label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Principal"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)]",
        className,
      )}
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch gap-1 px-2">
        {left.map(item)}
        <div className="flex shrink-0 items-center justify-center gap-1.5 px-1">
          <Link
            href={NEW_TRANSACTION_PATH}
            aria-current={pathname === NEW_TRANSACTION_PATH ? "page" : undefined}
            aria-label="Lançar movimentação"
            className={cn(PRIMARY_ACTION, "h-11 px-4")}
          >
            {NEW_TRANSACTION_LABEL}
          </Link>
          {voiceEntry}
        </div>
        {right.map(item)}
      </div>
    </nav>
  );
}

/** Atalho para Categorias no cabeçalho do celular (não cabe na barra inferior). */
export const CategoriesShortcut = withPathname<NavProps>(CategoriesShortcutView);

function CategoriesShortcutView({ className, pathname }: { className?: string; pathname: string }) {
  const active = isActive(pathname, CATEGORIES.href);
  return (
    <Link
      href={CATEGORIES.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-11 items-center rounded-sm px-2 text-sm text-muted-foreground hover:text-foreground",
        FOCUS,
        active && "font-medium text-foreground underline decoration-primary underline-offset-8",
        className,
      )}
    >
      {CATEGORIES.label}
    </Link>
  );
}
