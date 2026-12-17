import Link from "next/link";

import { BanknoteBackdrop } from "@/shared/ui/banknote-backdrop";
import { Wordmark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

// As três perguntas do app (CLAUDE.md).
const QUESTIONS = [
  "Quanto recebi neste mês?",
  "Quanto gastei neste mês?",
  "Quanto sobrou, no fim das contas?",
] as const;

/**
 * Entrar e criar conta: o primeiro contato com o MeuFinanceiro.
 * Celular: o palco (gravura + boas-vindas) no topo, compacto, e o formulário logo abaixo.
 * Computador: palco à esquerda, formulário à direita. O palco é sempre escuro (classe "dark"
 * local), nos dois temas. Sem animação: a única saudação está no palco.
 */
export default function WelcomeLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <WelcomeStage />
      <div className="relative flex flex-col items-center justify-center px-4 pt-10 pb-12 sm:px-8 lg:px-12">
        {/* Computador: no canto do formulário. Celular: na barra do palco (abaixo). */}
        <ThemeToggle className="absolute top-4 right-4 hidden lg:inline-flex" />
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </main>
  );
}

function WelcomeStage() {
  return (
    <div className="dark relative isolate flex flex-col bg-background px-6 pt-6 pb-10 text-foreground sm:px-10 lg:min-h-dvh lg:px-14 lg:py-12 xl:px-20">
      <BanknoteBackdrop />

      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="MeuFinanceiro, página inicial"
          className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Wordmark />
        </Link>
        <ThemeToggle className="lg:hidden" />
      </div>

      <div className="mt-12 grid max-w-lg gap-6 lg:my-auto">
        <p className="grid gap-1">
          <span className="text-base text-foreground/80 sm:text-lg">Boas-vindas ao</span>{" "}
          <span className="font-display text-[clamp(2.5rem,11vw,4rem)] leading-none font-semibold tracking-[-0.02em] lg:text-[clamp(3.5rem,5vw,5rem)]">
            MeuFinanceiro
          </span>
        </p>
        <p className="max-w-[34ch] text-base text-foreground/85">
          Registre o que entra e o que sai. Veja quanto sobrou no mês.
        </p>
        <ul className="hidden max-w-sm sm:grid">
          {QUESTIONS.map((text) => (
            <li
              key={text}
              className="border-t border-foreground/15 py-3 text-sm text-foreground/90"
            >
              {text}
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-10 hidden text-xs text-muted-foreground lg:block">
        Privado: cada conta vê só os próprios lançamentos.
      </p>
    </div>
  );
}
