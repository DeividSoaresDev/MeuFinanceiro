import { Bodoni_Moda } from "next/font/google";
import Link from "next/link";

import { cn } from "cn";

import { BanknoteBackdrop } from "@/shared/ui/banknote-backdrop";
import { BrandMark, Wordmark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

// Itálico da Bodoni só nas telas de boas-vindas: carregado (e pré-carregado) apenas aqui, sem
// pesar no restante do app.
const displayItalic = Bodoni_Moda({
  subsets: ["latin"],
  style: "italic",
  axes: ["opsz"],
  display: "swap",
});

// As três perguntas do app (CLAUDE.md), numeradas como as séries de uma cédula.
const QUESTIONS = [
  { numeral: "I", text: "Quanto recebi neste mês?" },
  { numeral: "II", text: "Quanto gastei neste mês?" },
  { numeral: "III", text: "Quanto sobrou, no fim das contas?" },
] as const;

/**
 * Entrar e criar conta: o primeiro contato com o MeuFinanceiro.
 * Celular: o palco (vídeo da cédula + boas-vindas) no topo e o formulário em uma folha de papel
 * que sobe por cima dele. Computador: palco à esquerda, formulário à direita.
 * O palco é sempre escuro (classe "dark" local), nos dois temas: é a "tinta" da cédula.
 */
export default function WelcomeLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <WelcomeStage />
      <div className="relative z-10 -mt-7 flex flex-col items-center justify-center rounded-t-[1.75rem] border-t border-foreground/10 bg-background px-4 pt-16 pb-12 shadow-[0_-18px_40px_-22px_color-mix(in_oklab,black_70%,transparent)] sm:px-8 lg:mt-0 lg:rounded-none lg:px-12 lg:shadow-none">
        <ThemeToggle className="absolute top-4 right-4" />
        <div className="w-full max-w-sm rounded-xl bg-card p-6 shadow-[0_24px_48px_-24px_color-mix(in_oklab,var(--foreground)_35%,transparent)] ring-1 ring-foreground/10 sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}

function WelcomeStage() {
  return (
    <div className="dark relative isolate flex min-h-[46svh] flex-col overflow-hidden bg-background px-6 pt-6 pb-16 text-foreground sm:px-10 lg:min-h-dvh lg:px-14 lg:py-12 xl:px-20">
      <BanknoteBackdrop variant="stage" />
      {/* Roseta da marca, grande e em traço fino, gravando-se sozinha no canto do palco. */}
      <BrandMark
        hairline
        className="pointer-events-none absolute -top-16 -right-36 -z-10 size-[26rem] animate-engrave text-primary/25 sm:-right-24 sm:size-[32rem] lg:top-1/2 lg:-right-48 lg:size-[40rem] lg:-translate-y-1/2"
      />

      <Link
        href="/"
        aria-label="MeuFinanceiro, página inicial"
        className="animate-rise self-start rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Wordmark />
      </Link>

      <div className="mt-auto grid max-w-xl gap-5 pt-14 lg:my-auto lg:gap-7 lg:pt-0">
        <p className="animate-rise text-2xs font-medium tracking-[0.24em] text-balance text-primary uppercase [animation-delay:120ms] sm:tracking-[0.32em]">
          Controle pessoal de receitas e despesas
        </p>

        <p className="grid gap-2 leading-[0.95]">
          <span
            className={cn(
              displayItalic.className,
              "animate-rise text-2xl text-foreground/80 [animation-delay:220ms] sm:text-3xl lg:text-4xl",
            )}
          >
            Seja bem-vindo ao
          </span>{" "}
          <span className="animate-rise font-display text-[clamp(2.25rem,10.5vw,4.5rem)] font-semibold tracking-[-0.025em] [animation-delay:340ms] lg:text-[clamp(3rem,5.2vw,5.75rem)]">
            MeuFinanceiro
          </span>
        </p>

        <div
          aria-hidden
          className="flex animate-rise items-center gap-3 text-primary [animation-delay:460ms]"
        >
          <span className="h-px w-10 bg-current/60" />
          <BrandMark className="size-4 text-current" />
          <span className="h-px max-w-48 flex-1 bg-current/60" />
        </div>

        <p className="max-w-md animate-rise text-sm text-foreground/85 [animation-delay:520ms] sm:text-base">
          Registre o que entra e o que sai. Veja, mês a mês, para onde foi cada real.
        </p>

        <ol className="hidden gap-3 sm:grid">
          {QUESTIONS.map(({ numeral, text }, index) => (
            <li
              key={numeral}
              className="flex animate-rise items-baseline gap-4"
              style={{ animationDelay: `${640 + index * 110}ms` }}
            >
              <span aria-hidden className="w-8 shrink-0 font-display text-lg text-primary">
                {numeral}
              </span>
              <span className="text-base text-foreground/90 lg:text-lg">{text}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="mt-10 hidden animate-rise text-xs text-muted-foreground [animation-delay:1000ms] lg:block">
        Privado: cada conta vê só os próprios lançamentos.
      </p>
    </div>
  );
}
