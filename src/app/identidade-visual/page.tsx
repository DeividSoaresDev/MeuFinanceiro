import type { Metadata } from "next";

import { Panel } from "@/shared/ui/panel";

import { DemoShell, SectionHeading } from "./_components/demo-shell";
import { ExpenseForm } from "./_components/expense-form";
import { Foundations } from "./_components/foundations";
import { Overview } from "./_components/overview";
import { Planning } from "./_components/planning";
import { TransactionsTable } from "./_components/transactions-table";

// Página interna de avaliação da identidade visual (etapa 4). Dados 100% fictícios.
// Antes da publicação (etapa 14), restringir ou remover esta rota.
export const metadata: Metadata = {
  title: "Identidade visual (demonstração)",
  robots: { index: false, follow: false },
};

export default function VisualIdentityPage() {
  return (
    <DemoShell>
      <Overview />

      <section aria-labelledby="movimentacoes" className="grid grid-cols-1 gap-6">
        <SectionHeading
          id="movimentacoes"
          title="Movimentações"
          description="Busca e filtros funcionam sobre os dados fictícios. No celular, a tabela vira um extrato agrupado por dia."
        />
        <TransactionsTable />
      </section>

      <Planning />

      <section aria-labelledby="formulario" className="grid grid-cols-1 gap-6">
        <SectionHeading
          id="formulario"
          title="Formulário"
          description="Validação real do valor digitado (o mesmo leitor do servidor). Experimente enviar vazio, ou digitar 12,345."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Panel className="lg:col-span-7" title="Nova despesa">
            <ExpenseForm />
          </Panel>
          <Panel
            className="lg:col-span-5"
            title="Como o formulário se comporta"
            bodyClassName="text-sm leading-6 text-muted-foreground"
          >
            <ul className="grid list-disc gap-2 pl-4">
              <li>
                O valor aceita o jeito brasileiro de digitar: 1.234,56, 89,9 ou 150. No celular,
                abre o teclado numérico com vírgula.
              </li>
              <li>
                Erros aparecem junto do campo, com ícone e texto, e são lidos por leitores de tela.
              </li>
              <li>A data da despesa é a data de calendário: não muda com o fuso do aparelho.</li>
              <li>
                Os botões principais ficam embaixo e à direita; no celular, ocupam a largura toda.
              </li>
            </ul>
          </Panel>
        </div>
      </section>

      <Foundations />
    </DemoShell>
  );
}
