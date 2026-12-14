import Link from "next/link";
import { Suspense } from "react";

import { HOME_PATH, SignOutButton, requireUser } from "@/modules/auth";
import { Wordmark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

import { BottomNav, CategoriesShortcut, SideNav } from "./_components/app-nav";

// Área autenticada. Com Cache Components, a moldura (cabeçalho e navegação) é estática e o que
// depende da sessão entra por trás de <Suspense>. A barreira real é requireUser(): cada página e
// Server Action desta área a chama antes de acessar dados (o proxy só redireciona de forma
// otimista, e a RLS protege o banco).
//
// Celular primeiro: navegação inferior com o botão "Lançar" no centro; no computador, lateral.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Precisa caber em 360 px sem rolagem horizontal (verificado em tests/e2e/real). */}
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3 sm:gap-4 sm:px-6">
        <Link
          href={HOME_PATH}
          className="min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="MeuFinanceiro, painel"
        >
          <Wordmark compact />
        </Link>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Suspense fallback={null}>
            <UserEmail />
          </Suspense>
          <CategoriesShortcut className="md:hidden" />
          <ThemeToggle />
          <SignOutButton />
        </div>
      </header>
      <div className="flex flex-1">
        <aside className="hidden w-60 shrink-0 border-r p-4 md:block">
          <SideNav className="sticky top-4" />
        </aside>
        <main className="min-w-0 flex-1 px-4 pt-8 pb-28 sm:px-6 md:pb-10">{children}</main>
      </div>
      <BottomNav className="md:hidden" />
    </div>
  );
}

async function UserEmail() {
  const user = await requireUser();
  if (!user.email) return null;
  return (
    <span className="hidden max-w-56 truncate text-sm text-muted-foreground lg:inline">
      {user.email}
    </span>
  );
}
