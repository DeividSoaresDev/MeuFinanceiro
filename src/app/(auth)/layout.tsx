import Link from "next/link";

import { Wordmark } from "@/shared/ui/brand";

// Telas de acesso: entrar, cadastro, recuperar e redefinir senha.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10">
      <Link
        href="/"
        className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="MeuFinanceiro, página inicial"
      >
        <Wordmark />
      </Link>
      <div className="w-full max-w-sm rounded-xl bg-card p-6 ring-1 ring-foreground/10 sm:p-8">
        {children}
      </div>
    </main>
  );
}
