import {
  CircleAlert,
  CircleCheck,
  Clock,
  Info,
  ListPlus,
  Loader2,
  OctagonAlert,
  Plus,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";

import { type Cents, formatMoney, formatMoneyCompact, toCents } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { Guilloche } from "@/shared/ui/guilloche";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Money } from "@/shared/ui/money";
import { MoneyInput } from "@/shared/ui/money-input";
import { Panel } from "@/shared/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Skeleton } from "@/shared/ui/skeleton";
import { Switch } from "@/shared/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";
import { UsageMeter } from "@/shared/ui/usage-meter";

import { DEMO_TOTAL_BALANCE, DEMO_TRANSACTIONS } from "../_data/fictitious";
import { SectionHeading } from "./demo-shell";
import { StatementRow } from "./statement-list";

const c = toCents;

export function Foundations() {
  return (
    <section aria-labelledby="fundamentos" className="grid grid-cols-1 gap-6">
      <SectionHeading
        id="fundamentos"
        title="Fundamentos"
        description="Os dois temas lado a lado, a paleta, a tipografia, a formatação de valores e os componentes com seus estados."
      />
      <ThemesSideBySide />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Palette className="lg:col-span-7" />
        <MoneyFormats className="lg:col-span-5" />
      </div>
      <Typography />
      <ComponentStates />
    </section>
  );
}

// ---------------------------------------------------------------------------------------------

function ThemesSideBySide() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <ThemePreview theme="light" title="Tema claro" subtitle="Papel frio, tinta azul-ardósia" />
      <ThemePreview theme="dark" title="Tema escuro" subtitle="Tinta noturna, não preto" />
    </div>
  );
}

function ThemePreview({
  theme,
  title,
  subtitle,
}: {
  theme: "light" | "dark";
  title: string;
  subtitle: string;
}) {
  const sample = DEMO_TRANSACTIONS.find((t) => t.id === "t06");
  return (
    <figure
      className={cn(theme, "overflow-hidden rounded-xl border bg-background text-foreground")}
    >
      <figcaption className="flex items-baseline justify-between gap-3 border-b px-5 py-3">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-muted-foreground">{subtitle}</span>
      </figcaption>
      <div className="grid gap-3 p-4 sm:p-5">
        <div className="relative isolate overflow-hidden rounded-xl border bg-note px-5 py-5">
          <Guilloche className="absolute inset-0 -z-10 size-full" />
          <p className="text-xs text-muted-foreground">Saldo em contas</p>
          <Money value={DEMO_TOTAL_BALANCE} size="lg" className="mt-1 block text-[2rem]" />
        </div>
        <div className="rounded-xl border bg-card">
          <ul>{sample && <StatementRow transaction={sample} />}</ul>
        </div>
        <div className="grid gap-3 rounded-xl border bg-card p-4">
          <UsageMeter label="Moradia" used={c(258_632)} limit={c(260_000)} />
          <div className="flex gap-2">
            <Button size="sm">Salvar</Button>
            <Button size="sm" variant="outline">
              Cancelar
            </Button>
          </div>
        </div>
      </div>
    </figure>
  );
}

// ---------------------------------------------------------------------------------------------

const PALETTE: readonly {
  group: string;
  tokens: readonly { name: string; cssVar: string; light: string; dark: string; text?: boolean }[];
}[] = [
  {
    group: "Base",
    tokens: [
      { name: "Papel (fundo)", cssVar: "--background", light: "#F4F6F4", dark: "#0F1622" },
      { name: "Superfície", cssVar: "--card", light: "#FFFFFF", dark: "#151F2D" },
      {
        name: "Tinta (texto)",
        cssVar: "--foreground",
        light: "#16212B",
        dark: "#E6EBEF",
        text: true,
      },
      {
        name: "Tinta secundária",
        cssVar: "--muted-foreground",
        light: "#5A6670",
        dark: "#97A3AF",
        text: true,
      },
      { name: "Régua (bordas)", cssVar: "--border", light: "#D5DBD6", dark: "#2A3647" },
    ],
  },
  {
    group: "Marca",
    tokens: [
      { name: "Anil", cssVar: "--primary", light: "#3346B8", dark: "#8D9BFA" },
      { name: "Anil suave", cssVar: "--accent", light: "#E9ECF9", dark: "#1E2A44" },
      { name: "Cédula", cssVar: "--note", light: "#EEF0FA", dark: "#18223A" },
    ],
  },
  {
    group: "Significado",
    tokens: [
      { name: "Entrada", cssVar: "--positive", light: "#17734F", dark: "#5BC497", text: true },
      { name: "Saída / erro", cssVar: "--negative", light: "#B03A2E", dark: "#F2907F", text: true },
      { name: "Atenção", cssVar: "--warning", light: "#8A5A00", dark: "#E0B252", text: true },
    ],
  },
  {
    group: "Gráficos (ordem fixa)",
    tokens: [
      { name: "Série 1 (anil)", cssVar: "--chart-1", light: "#3346B8", dark: "#7C8CF2" },
      { name: "Série 2 (cobre)", cssVar: "--chart-2", light: "#C46A2B", dark: "#D9813F" },
      { name: "Série 3 (ameixa)", cssVar: "--chart-3", light: "#8A4F9E", dark: "#B57AD0" },
      { name: "Série 4 (pinho)", cssVar: "--chart-4", light: "#138A62", dark: "#3FAE80" },
    ],
  },
];

function Palette({ className }: { className?: string }) {
  return (
    <Panel
      className={className}
      title="Paleta"
      description="Contraste de texto de 5,4:1 a 16:1 nos dois temas. Cores de gráfico validadas para daltonismo."
    >
      <div className="grid gap-6">
        {PALETTE.map((group) => (
          <div key={group.group} className="grid gap-2.5">
            <h4 className="text-xs font-medium text-muted-foreground">{group.group}</h4>
            <ul className="grid gap-2 sm:grid-cols-2">
              {group.tokens.map((token) => (
                <li key={token.cssVar} className="flex items-center gap-3">
                  <span className="flex shrink-0 overflow-hidden rounded-md border">
                    <span
                      aria-hidden
                      className="size-8"
                      style={{ background: token.light }}
                      title={`Claro ${token.light}`}
                    />
                    <span
                      aria-hidden
                      className="size-8"
                      style={{ background: token.dark }}
                      title={`Escuro ${token.dark}`}
                    />
                  </span>
                  <span className="grid min-w-0 leading-tight">
                    <span className="truncate text-sm">{token.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {token.light} / {token.dark}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------

const FORMAT_SAMPLES: readonly { label: string; value: Cents }[] = [
  { label: "Zero", value: c(0) },
  { label: "Um centavo", value: c(1) },
  { label: "Logo abaixo de mil", value: c(99_999) },
  { label: "Milhares", value: c(850_000) },
  { label: "Milhões", value: c(120_000_000) },
  { label: "Negativo", value: c(-123_456) },
];

function MoneyFormats({ className }: { className?: string }) {
  return (
    <Panel
      className={className}
      title="Valores monetários"
      description="Sempre a partir de centavos inteiros. A forma compacta só abrevia a partir de R$ 1.000."
    >
      <div className="grid gap-6">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="pb-2 font-medium">
                Caso
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                Normal
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                Compacta
              </th>
            </tr>
          </thead>
          <tbody>
            {FORMAT_SAMPLES.map((s) => (
              <tr key={s.label} className="border-b last:border-0">
                <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                  {s.label}
                </th>
                <td className="py-2 text-right">{formatMoney(s.value)}</td>
                <td className="py-2 text-right">{formatMoneyCompact(s.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="grid gap-3 text-sm">
          <ToneRow label="Neutro">
            <Money value={c(-123_456)} />
          </ToneRow>
          <ToneRow label="Fluxo: entrada e saída">
            <span className="flex gap-4">
              <Money value={c(820_000)} tone="flow" />
              <Money value={c(-41_237)} tone="flow" />
            </span>
          </ToneRow>
          <ToneRow label="Saldo negativo">
            <Money value={c(-12_890)} tone="balance" />
          </ToneRow>
          <ToneRow label="Destaque">
            <Money value={c(2_380_140)} size="lg" />
          </ToneRow>
        </dl>
      </div>
    </Panel>
  );
}

function ToneRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function Typography() {
  const specimens: readonly { role: string; spec: string; sample: ReactNode }[] = [
    {
      role: "Número de destaque",
      spec: "Source Serif 4, 56 px, peso 500",
      sample: <Money value={DEMO_TOTAL_BALANCE} size="display" />,
    },
    {
      role: "Valor de painel",
      spec: "Source Serif 4, 24 px, peso 500",
      sample: <Money value={c(985_000)} size="lg" />,
    },
    {
      role: "Título de página",
      spec: "IBM Plex Sans, 24/32 px, peso 600",
      sample: <span className="text-2xl font-semibold tracking-tight">Movimentações</span>,
    },
    {
      role: "Título de painel",
      spec: "IBM Plex Sans, 15/24 px, peso 600",
      sample: (
        <span className="text-[0.9375rem] font-semibold tracking-tight">Próximas contas</span>
      ),
    },
    {
      role: "Texto",
      spec: "IBM Plex Sans, 14/20 px, peso 400",
      sample: (
        <span className="text-sm">
          A fatura fecha no dia 5 e vence no dia 12. Compras a partir do fechamento entram na fatura
          seguinte.
        </span>
      ),
    },
    {
      role: "Legenda",
      spec: "IBM Plex Sans, 12/16 px, peso 400",
      sample: <span className="text-xs text-muted-foreground">Vence em 3 dias</span>,
    },
  ];

  const column = [c(111_111), c(888_888), c(1_010_101), c(47_990), c(2_350)];

  return (
    <Panel
      title="Tipografia"
      description="Serifa só nos números que importam (eco das cédulas); a interface inteira em IBM Plex Sans."
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_17rem]">
        <dl className="divide-y">
          {specimens.map((s) => (
            <div
              key={s.role}
              className="grid gap-1 py-4 first:pt-0 sm:grid-cols-[11rem_1fr] sm:items-baseline sm:gap-6"
            >
              <dt className="grid">
                <span className="text-sm font-medium">{s.role}</span>
                <span className="text-xs text-muted-foreground">{s.spec}</span>
              </dt>
              <dd className="min-w-0 overflow-x-auto">{s.sample}</dd>
            </div>
          ))}
        </dl>
        <div className="grid content-start gap-3">
          <h4 className="text-sm font-medium">Algarismos alinhados</h4>
          <p className="text-xs leading-5 text-muted-foreground">
            No IBM Plex Sans todo algarismo tem a mesma largura, então colunas de valores alinham as
            casas decimais sem ajuste. Tabelas ainda declaram algarismos tabulares, para o caso de a
            fonte reserva entrar em uso.
          </p>
          <figure className="grid gap-1 rounded-lg border p-3 text-sm">
            <figcaption className="text-xs text-muted-foreground">
              Valores alinhados pela direita
            </figcaption>
            {column.map((v) => (
              <span key={v} className="text-right tabular-nums">
                {formatMoney(v)}
              </span>
            ))}
          </figure>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------

function ComponentStates() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel title="Botões" description="Use Tab para ver o foco de teclado em qualquer controle.">
        <div className="grid gap-5">
          <StateRow label="Variantes">
            <Button>Principal</Button>
            <Button variant="secondary">Secundário</Button>
            <Button variant="outline">Contorno</Button>
            <Button variant="ghost">Discreto</Button>
            <Button variant="destructive">Excluir</Button>
            <Button variant="link">Link</Button>
          </StateRow>
          <StateRow label="Estados">
            <Button>Padrão</Button>
            <Button className="border-ring ring-3 ring-ring/50">Com foco</Button>
            <Button disabled>Desabilitado</Button>
            <Button disabled aria-busy>
              <Loader2 className="animate-spin" aria-hidden data-icon="inline-start" />
              Salvando
            </Button>
          </StateRow>
          <StateRow label="Tamanhos e ícones">
            <Button size="sm">Pequeno</Button>
            <Button>Médio</Button>
            <Button size="lg" className="h-10 px-4">
              <Plus aria-hidden data-icon="inline-start" />
              Nova movimentação
            </Button>
            <Button size="icon" variant="outline" aria-label="Adicionar">
              <Plus aria-hidden />
            </Button>
          </StateRow>
        </div>
      </Panel>

      <Panel title="Campos" description="Erro sempre com ícone e mensagem, não só com cor.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="estado-padrao">Padrão</Label>
            <Input id="estado-padrao" placeholder="Descrição" className="h-10" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="estado-preenchido">Preenchido</Label>
            <Input id="estado-preenchido" defaultValue="Supermercado" className="h-10" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="estado-erro">Com erro</Label>
            <MoneyInput
              id="estado-erro"
              defaultValue="12,345"
              invalid
              aria-describedby="estado-erro-msg"
            />
            <p id="estado-erro-msg" className="flex items-center gap-1.5 text-xs text-destructive">
              <OctagonAlert className="size-3.5" aria-hidden />
              Valor inválido. Use o formato 1.234,56.
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="estado-desabilitado">Desabilitado</Label>
            <Input
              id="estado-desabilitado"
              disabled
              defaultValue="Conta corrente"
              className="h-10"
            />
          </div>
        </div>
      </Panel>

      <Panel title="Seletores" description="Lista, alternância e período.">
        <div className="grid gap-5">
          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor="estado-select">Conta</Label>
            <Select defaultValue="checking">
              <SelectTrigger id="estado-select" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="checking">Conta corrente</SelectItem>
                <SelectItem value="savings">Poupança</SelectItem>
                <SelectItem value="wallet">Carteira</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2.5 text-sm">
              <Switch defaultChecked /> Ligado
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <Switch /> Desligado
            </label>
            <label className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <Switch disabled /> Desabilitado
            </label>
          </div>
          <Tabs defaultValue="month">
            <TabsList aria-label="Período">
              <TabsTrigger value="month">Mês</TabsTrigger>
              <TabsTrigger value="quarter">Trimestre</TabsTrigger>
              <TabsTrigger value="year">Ano</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </Panel>

      <Panel title="Etiquetas, dicas e avisos" description="Status com ícone e texto.">
        <div className="grid gap-5">
          <div className="flex flex-wrap gap-2">
            <StatusTag tone="positive" Icon={CircleCheck}>
              Paga
            </StatusTag>
            <StatusTag tone="muted" Icon={Clock}>
              Pendente
            </StatusTag>
            <StatusTag tone="warning" Icon={CircleAlert}>
              Perto do limite
            </StatusTag>
            <StatusTag tone="negative" Icon={OctagonAlert}>
              Atrasada
            </StatusTag>
          </div>
          <div className="flex items-center gap-2 text-sm">
            Resultado do mês
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="O que é o resultado do mês?"
                  className="rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Info className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-60">
                Receitas menos despesas do mês. Transferências entre suas contas não entram.
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="grid gap-2">
            <Notice tone="info" Icon={Info}>
              A fatura de dezembro vence em 3 dias.
            </Notice>
            <Notice tone="warning" Icon={TriangleAlert}>
              Moradia usou 99% do orçamento de dezembro.
            </Notice>
            <Notice tone="negative" Icon={OctagonAlert}>
              Não foi possível ler o arquivo. Envie um extrato OFX ou CSV.
            </Notice>
          </div>
        </div>
      </Panel>

      <Panel title="Carregando" description="Esqueleto com a forma do conteúdo final.">
        <ul className="grid gap-4" aria-busy aria-label="Carregando movimentações">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3.5">
              <Skeleton className="size-9 rounded-lg" />
              <div className="grid flex-1 gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-3.5 w-20" />
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Vazio" description="Diz o que falta e oferece a próxima ação.">
        <EmptyState
          icon={ListPlus}
          title="Nenhuma movimentação em janeiro"
          description="Registre a primeira receita ou despesa do mês para ver o resumo aqui."
          action={
            <Button size="sm">
              <Plus aria-hidden data-icon="inline-start" />
              Adicionar movimentação
            </Button>
          }
        />
      </Panel>
    </div>
  );
}

function StateRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

const TAG_TONES = {
  positive: "bg-positive-soft text-positive",
  negative: "bg-negative-soft text-negative",
  warning: "bg-warning-soft text-warning",
  muted: "bg-muted text-muted-foreground",
} as const;

function StatusTag({
  tone,
  Icon,
  children,
}: {
  tone: keyof typeof TAG_TONES;
  Icon: typeof Info;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        TAG_TONES[tone],
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

const NOTICE_TONES = {
  info: "bg-accent text-accent-foreground",
  warning: "bg-warning-soft [&_svg]:text-warning",
  negative: "bg-negative-soft [&_svg]:text-negative",
} as const;

function Notice({
  tone,
  Icon,
  children,
}: {
  tone: keyof typeof NOTICE_TONES;
  Icon: typeof Info;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-sm",
        NOTICE_TONES[tone],
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
