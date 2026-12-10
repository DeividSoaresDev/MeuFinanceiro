import Link from "next/link";
import { Suspense } from "react";

import { HOME_PATH, SignOutButton, requireUser } from "@/modules/auth";
import { Wordmark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

// Área autenticada. Com Cache Components, a moldura (cabeçalho) é estática e o que depende da
// sessão entra por trás de <Suspense>. A barreira real é requireUser(): cada página e Server
// Action desta área a chama antes de acessar dados (o proxy só redireciona de forma otimista, e
// a RLS protege o banco).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b px-4 py-3 sm:px-6">
        <Link
          href={HOME_PATH}
          className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="MeuFinanceiro, painel"
        >
          <Wordmark />
        </Link>
        <div className="flex items-center gap-2">
          <Suspense fallback={null}>
            <UserEmail />
          </Suspense>
          <ThemeToggle />
          <SignOutButton />
        </div>
      </header>
      <main className="flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

async function UserEmail() {
  const user = await requireUser();
  if (!user.email) return null;
  return (
    <span className="hidden max-w-56 truncate text-sm text-muted-foreground sm:inline">
      {user.email}
    </span>
  );
}
