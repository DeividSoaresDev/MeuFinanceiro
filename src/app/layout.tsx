import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";

import { ThemeScript } from "@/shared/ui/theme-script";
import { TooltipProvider } from "@/shared/ui/tooltip";

import "./globals.css";

// Interface, tabelas e textos: IBM Plex Sans (algarismos tabulares, leitura técnica e sóbria).
const sans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

// Números de destaque (resultado do mês, totais): Source Serif 4, eco da tipografia das cédulas.
const display = Source_Serif_4({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "MeuFinanceiro",
  description: "Controle pessoal de receitas e despesas: quanto recebeu, gastou e sobrou no mês.",
  applicationName: "MeuFinanceiro",
  // App pessoal, atrás de login: não indexar (ver também robots.ts).
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1622" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: a classe "dark" é aplicada pelo ThemeScript antes da hidratação.
    <html
      lang="pt-BR"
      className={`${sans.variable} ${display.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
