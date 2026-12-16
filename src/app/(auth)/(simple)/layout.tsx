import Link from "next/link";

import { Wordmark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

// Telas de senha (recuperar e redefinir): cartão centralizado sobre o papel liso.
// Entrar e criar conta usam o palco de boas-vindas, em ../(welcome)/layout.tsx.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10">
      <ThemeToggle className="absolute top-4 right-4" />
      <Link
        href="/"
        className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="MeuFinanceiro, página inicial"
      >
        <Wordmark />
      </Link>
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 sm:p-8">{children}</div>
    </main>
  );
}
