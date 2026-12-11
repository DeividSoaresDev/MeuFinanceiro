"use client";

import {
  CalendarRange,
  LayoutDashboard,
  ListOrdered,
  Plus,
  Tags,
  Target,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "cn";

type NavItem = { href: string; label: string; Icon: LucideIcon };

export const NEW_TRANSACTION_PATH = "/movimentacoes/nova";

const DASHBOARD: NavItem = { href: "/painel", label: "Painel", Icon: LayoutDashboard };
const TRANSACTIONS: NavItem = {
  href: "/movimentacoes",
  label: "Movimentações",
  Icon: ListOrdered,
};
const PLANNING: NavItem = { href: "/planejamento", label: "Planejamento", Icon: Target };
const HISTORY: NavItem = { href: "/historico", label: "Histórico", Icon: CalendarRange };
const CATEGORIES: NavItem = { href: "/categorias", label: "Categorias", Icon: Tags };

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

/** Navegação lateral (computador). */
type NavProps = { className?: string };

export const SideNav = withPathname<NavProps>(SideNavView);

function SideNavView({ className, pathname }: { className?: string; pathname: string }) {
  return (
    <nav aria-label="Principal" className={cn("grid gap-1", className)}>
      <Link
        href={NEW_TRANSACTION_PATH}
        aria-current={pathname === NEW_TRANSACTION_PATH ? "page" : undefined}
        className="mb-3 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden />
        Lançar
      </Link>
      {[DASHBOARD, TRANSACTIONS, PLANNING, HISTORY, CATEGORIES].map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              active && "bg-accent font-medium text-accent-foreground hover:bg-accent",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Navegação inferior (celular), com o botão de lançamento no centro. */
export const BottomNav = withPathname<NavProps>(BottomNavView);

function BottomNavView({ className, pathname }: { className?: string; pathname: string }) {
  const left = [DASHBOARD, TRANSACTIONS];
  const right = [PLANNING, HISTORY];

  const item = ({ href, label, Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[0.6875rem] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active && "font-medium text-foreground",
        )}
      >
        <Icon className={cn("size-5", active && "text-primary")} aria-hidden />
        <span className="max-w-full truncate">{label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Principal"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur",
        className,
      )}
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch gap-1 px-2">
        {left.map(item)}
        <div className="flex flex-1 items-center justify-center">
          <Link
            href={NEW_TRANSACTION_PATH}
            aria-current={pathname === NEW_TRANSACTION_PATH ? "page" : undefined}
            aria-label="Lançar movimentação"
            className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Plus className="size-6" aria-hidden />
          </Link>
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
      aria-label="Categorias"
      title="Categorias"
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        active && "bg-accent text-accent-foreground",
        className,
      )}
    >
      <Tags className="size-4" aria-hidden />
    </Link>
  );
}
