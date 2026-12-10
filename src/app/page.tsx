import Link from "next/link";

import { BrandMark } from "@/shared/ui/brand";

// Marcador provisório: as telas reais chegam a partir da etapa 6.
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
      <BrandMark className="size-10" />
      <h1 className="font-display text-3xl font-semibold tracking-tight">MeuFinanceiro</h1>
      <p className="text-sm text-muted-foreground">Em construção.</p>
      <Link
        href="/identidade-visual"
        className="mt-2 rounded-sm text-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        Ver a demonstração da identidade visual
      </Link>
    </main>
  );
}
