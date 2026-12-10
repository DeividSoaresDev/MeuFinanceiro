# MeuFinanceiro — Regras de Desenvolvimento

Aplicação web de gestão financeira pessoal: receitas, despesas, contas bancárias, cartões de crédito,
parcelamentos, investimentos, orçamentos, metas, relatórios e inteligência financeira.

> **Status:** etapa 4 (identidade visual) entregue, **aguardando aprovação**. Existem as
> bibliotecas base (`money.ts`, `dates.ts`), a regra pura de ciclo de faturas
> (`credit-cards/domain`), os componentes visuais em `src/shared/ui` e a página de demonstração
> `/identidade-visual` (dados fictícios). Não há banco, autenticação nem telas reais. Não trate
> nenhuma funcionalidade como existente até que esteja no repositório.

## Stack

| Camada                  | Tecnologia                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Linguagem               | TypeScript em modo `strict` (sem `any` implícito)                                      |
| Framework               | Next.js (App Router) — monólito modular, Server Components + Server Actions            |
| UI                      | Tailwind CSS + shadcn/ui (Radix), Recharts para gráficos                               |
| Formulários / validação | React Hook Form + Zod (o mesmo schema valida cliente e servidor)                       |
| Banco                   | PostgreSQL gerenciado pelo Supabase                                                    |
| Autenticação            | Supabase Auth (e-mail/senha + MFA opcional)                                            |
| Autorização             | Row Level Security (RLS) no Postgres — obrigatória em toda tabela com dados do usuário |
| Migrações               | Supabase CLI (`supabase/migrations/*.sql`), versionadas no git                         |
| Testes                  | Vitest (unitário/integração), Playwright (E2E)                                         |
| Qualidade               | ESLint + Prettier, `tsc --noEmit` no CI                                                |
| Gerenciador de pacotes  | npm                                                                                    |

## Regras permanentes

### Dinheiro e números

- **Valores monetários são inteiros em centavos** (`bigint` no banco, `number` inteiro no TS). Nunca `float`/`real`/`double`.
- Toda aritmética monetária passa por `src/shared/lib/money.ts`. Formatação só na camada de UI (`formatMoney`, que usa `Intl.NumberFormat('pt-BR')` com texto decimal exato).
- O tipo `Cents` é "marcado": um `number` solto não compila onde se espera centavos. Valores vindos de fora (banco, formulário) entram por `toCents`/`parseMoney`, que validam. Nunca `parseFloat`, `toFixed` ou divisão por 100 para obter valores.
- Divisão de parcelas: distribuir o resto em centavos (ex.: R$ 100,00 / 3 = 33,34 + 33,33 + 33,33). A soma das parcelas deve sempre bater com o total — cobrir com teste.
- Moeda padrão BRL; armazenar o código da moeda (`currency`) nas tabelas que movimentam valor, para permitir multimoeda no futuro.

### Datas

- Fuso de referência: `America/Sao_Paulo`. Timestamps em `timestamptz`; datas de competência (vencimento, data da transação) em `date`.
- Distinguir **data da transação** de **data de competência/fatura** (essencial para cartão de crédito).
- Datas de calendário são `IsoDate` (texto `YYYY-MM-DD`) e meses de competência são `YearMonth` (`YYYY-MM`), ambos em `src/shared/lib/dates.ts`. Nunca usar `Date` para elas.
- "Hoje" é sempre `todayInAppTimeZone()`, nunca `new Date()` formatado: o servidor de produção roda em UTC.
- A aritmética de calendário é inteira (sem `Date`, sem fuso). `date-fns`/`@date-fns/tz` só convertem instante → data em São Paulo (e, na UI, exibição em pt-BR).
- `npm run test:tz` roda a suíte em 4 fusos (São Paulo, UTC, Nova York, Chatham); regras de data devem passar em todos.

### Segurança

- RLS habilitada em todas as tabelas com `user_id`; política padrão `user_id = auth.uid()`. Nenhuma tabela nova sem política.
- A `service_role` key nunca vai para o cliente nem para variáveis `NEXT_PUBLIC_*`.
- Toda entrada externa (formulário, Server Action, rota de API) é validada com Zod no servidor.
- Segredos apenas em `.env.local` (não versionado). Manter `.env.example` atualizado, sem valores reais.
- Não registrar em log dados financeiros ou pessoais (valores, descrições, e-mails).
- Dados enviados a serviços de IA devem ser mínimos e agregados; nunca enviar credenciais ou identificadores pessoais.

### Arquitetura

- Organização por **módulo de domínio** em `src/modules/<modulo>/`. Um módulo não importa internals de outro; usa apenas o que ele exporta em `index.ts`. Ver "Fronteiras entre módulos" abaixo — é verificado pelo lint.
- Regras de negócio e cálculos ficam em `domain/` como funções puras, sem dependência de Next.js ou Supabase — são as primeiras a ganhar testes.
- Acesso a dados somente em `infrastructure/` (repositórios). Componentes de UI não chamam o banco diretamente.
- Server Actions ficam em `application/` e apenas orquestram: validar → autorizar → chamar domínio/repositório → revalidar.
- Saldos são **derivados das transações** (view ou consulta), não editados à mão. Se for necessário cache de saldo, ele é recalculável.
- Exclusões de registros financeiros são lógicas (`deleted_at`) quando afetam histórico/relatórios.

### Banco de dados

- Toda mudança de schema é uma nova migração SQL; nunca editar uma migração já aplicada.
- Nomes de tabelas e colunas em inglês, `snake_case`, plural para tabelas. Textos de interface em português.
- Chaves primárias `uuid`. Toda tabela com `created_at`, `updated_at`; tabelas de usuário com `user_id`.
- Restrições no banco (`check`, `foreign key`, `not null`) além da validação Zod.
- Após alterar o schema, regenerar os tipos TypeScript do Supabase.

### Código

- Componentes e arquivos em inglês; textos exibidos ao usuário em português (pt-BR).
- Sem dependências novas sem justificativa; preferir o que a stack já oferece.
- Funções de domínio com teste unitário; fluxos críticos (lançar despesa, pagar fatura, parcelar) com teste E2E.
- Antes de concluir uma tarefa: `npm run lint`, `npm run typecheck` e `npm test` devem passar.

### Processo

- Implementar por fases, um módulo de cada vez; apresentar o plano antes de mudanças grandes.
- Não inventar dados, telas ou funcionalidades como se já existissem.
- Não instalar dependências sem necessidade.
- Commits pequenos e descritivos; nunca commitar `.env*` (exceto `.env.example`).

## Decisões aprovadas (2026-12-09)

- **Banco de desenvolvimento:** projeto Supabase **remoto, plano gratuito** (sem Docker). Criar
  o projeto, gerar chaves ou aplicar migrações remotas exige aprovação explícita do usuário.
- **Repositório:** git local (branch `main`). GitHub privado fica para etapa posterior.
- **Publicação:** Vercel, na etapa de publicação.
- **Inteligência financeira:** regras determinísticas próprias, sem API de IA paga. Integração
  com IA só após nova avaliação e aprovação.
- Somente **dados fictícios** em desenvolvimento.
- Pedir aprovação antes de decisões envolvendo credenciais, custos, serviços externos ou ações
  destrutivas.

### Modelo financeiro (resumo)

- Valores `bigint` em centavos com `check (amount > 0)`; o tipo da movimentação define o sinal.
- Datas de competência como string `YYYY-MM-DD` no TS (sem `Date` para elas).
- Transferência = 2 linhas em `transactions` ligadas por `transfer_id`.
- Cartão: `card_purchases` (data da compra) → `card_installments` (cada parcela aponta para sua
  fatura em `card_statements`). Total da fatura e limite disponível são derivados.
- Compra a partir do dia de fechamento vai para a fatura seguinte; dia inexistente no mês
  (ex.: 31 em fevereiro) usa o último dia do mês.
- Vencimento no mesmo mês do fechamento se `dueDay > closingDay`, senão no mês seguinte. Se o
  limite ao fim do mês fizer o vencimento coincidir com o fechamento (ex.: fecha 28, vence 30, em
  fevereiro), vence no dia seguinte ao fechamento.
- A fatura é identificada pelo mês **nominal** de vencimento (`referenceMonth`), mesmo quando a
  data foi ajustada — assim faturas consecutivas nunca repetem a referência.
- Parcela N entra N−1 faturas depois da primeira. Teto técnico: 99 parcelas (`MAX_INSTALLMENTS`).
- Implementado e testado em `src/modules/credit-cards/domain/statement-cycle.ts`.
- Histórico em `audit_log` (trigger, `jsonb` old/new) + exclusão lógica (`deleted_at`).
- Duplicidade na importação: `FITID` (OFX) ou impressão digital (data + valor + descrição
  normalizada + conta).

## Identidade visual (etapa 4)

- Direção "papel-moeda": papel frio `#f4f6f4`, tinta `#16212b`, anil `#3346b8`; tema escuro
  "tinta noturna" `#0f1622` (azul profundo, não preto). Tokens em `src/app/globals.css`
  (`:root`/`.light` e `.dark`); usar sempre os tokens (`bg-card`, `text-positive`…), nunca hex.
- Fontes: IBM Plex Sans na interface e tabelas (algarismos já tabulares); Source Serif 4 só
  para valores em destaque e a marca. Guilloché (`Guilloche`) é o elemento de assinatura: um
  por tela, no cartão de saldo.
- Cor nunca é o único sinal: sinal +/−, ícone ou texto sempre junto. Vermelho só para o que
  exige atenção (atraso, limite ultrapassado, erro). Totais de dia do extrato ficam neutros.
- Valores: componente `Money` (sinal U+2212, `R$` e centavos menores nos tamanhos grandes);
  `formatMoneyCompact` só em eixos e espaços estreitos.
- Gráficos (`src/shared/ui/charts`): paleta `--chart-1..4` em ordem fixa, validada para
  daltonismo nos dois temas; um eixo só; tabela de dados acessível; renderizados só no cliente
  (`ClientOnly`), porque o Recharts usa `Math.random()` e mede o contêiner.
- Tema: script inline (`ThemeScript`, chave `mf-theme` no `localStorage`) evita piscar;
  `ThemeToggle` com claro, escuro e sistema.
- shadcn/ui (Radix, preset nova) com aliases em `components.json` para `@/shared/ui`,
  `@/shared/lib/utils`, `@/shared/hooks`; `cn` vem do pacote `cn`.
- `/identidade-visual` é uma página interna com `noindex`: **restringir ou remover antes da
  publicação (etapa 14)**.

## Fronteiras entre módulos

Verificadas pela regra ESLint local `local/module-boundaries` (`eslint-rules/module-boundaries.mjs`,
testada em `eslint-rules/*.test.ts`). Violação = erro no `npm run lint`.

| De                       | Pode importar                                                                   | Não pode importar                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/app` (rotas)        | `@/modules/<m>` (index), `@/shared/*`, `src/app`                                | arquivos internos de módulos                                                                      |
| `src/modules/<m>`        | qualquer arquivo do próprio `<m>`*, `@/modules/<outro>` (index), `@/shared/*`   | internals de outro módulo, `src/app`                                                              |
| `src/modules/<m>/domain` | o próprio `domain/`, `schemas.ts`, `@/shared/lib/*`, libs puras (date-fns, zod) | `next`, `react`, `@supabase/*`, `@/shared/lib/supabase`, `application/`, `infrastructure/`, `ui/` |
| `src/modules/<m>/ui`     | `application/`, `domain/`, `schemas.ts` do próprio módulo                       | `infrastructure/`                                                                                 |
| `src/shared`             | `@/shared/*`, pacotes                                                           | qualquer módulo, `src/app`                                                                        |

\* respeitando as linhas de `domain` e `ui`. Vale para `import`, `import type`, `export … from` e
`import()` dinâmico, com alias `@/` ou caminho relativo. A API pública de um módulo é
**somente** o que seu `index.ts` exporta. Para expor algo novo, exporte-o no `index.ts`; não
desative a regra.

## Etapas

1 planejamento ✅ · 2 ambiente ✅ · 3 estrutura inicial ✅ · 4 identidade visual · 5 banco + auth ·
6 núcleo financeiro (contas, categorias, movimentações) · 7 painel · 8 cartões e parcelamentos ·
9 planejamento (orçamentos, metas, recorrências) · 10 investimentos · 11 importação OFX/CSV ·
12 relatórios e insights · 13 testes e otimização · 14 publicação.

## Comandos

| Comando                | O que faz                                                 |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Servidor de desenvolvimento (http://localhost:3000)       |
| `npm run lint`         | ESLint                                                    |
| `npm run typecheck`    | `next typegen` + `tsc --noEmit`                           |
| `npm run format:check` | Prettier (verificação); `npm run format` corrige          |
| `npm test`             | Vitest (`src/**/*.test.ts` e `eslint-rules/*.test.ts`)    |
| `npm run test:tz`      | Suíte unitária em 4 fusos horários                        |
| `npm run test:e2e`     | Playwright (desktop + celular), sobe o `next dev` sozinho |
| `npm run check`        | lint + typecheck + formatação + testes unitários          |

## Ambiente

- Windows 10, Node 24, npm 11, git. Docker **não** instalado; o Supabase de desenvolvimento é
  remoto. Supabase CLI será usado via `npx` (dependência de desenvolvimento), sem instalação
  global.
- Projeto em `C:\Projetos\MeuFinanceiro`, **fora do OneDrive**.
- Next.js 16: antes de escrever código de framework, consultar `node_modules/next/dist/docs/`
  (ver `AGENTS.md`); APIs podem diferir de versões anteriores.
- Avisos `ERESOLVE` no `npm install` vêm de plugins do `eslint-config-next` que ainda declaram
  ESLint ≤ 9; o lint funciona com ESLint 10.

## Estrutura de pastas

```
src/
  app/                      # rotas (Next.js App Router) — finas, delegam aos módulos
    (auth)/                 # entrar, cadastro, recuperar-senha
    (app)/                  # área autenticada: painel, movimentacoes, contas, cartoes, planejamento,
                            # investimentos, importacao, insights, configuracoes (URLs em pt-BR)
    api/                    # apenas webhooks/integrações externas
  modules/
    <modulo>/               # accounts, categories, transactions, recurring, credit-cards (inclui
      domain/               #   parcelamentos), budgets, goals, investments, imports, reports, insights
      application/
      infrastructure/
      ui/
      schemas.ts
      index.ts
  shared/
    lib/                    # money, dates, supabase clients, utils
    ui/                     # componentes genéricos (shadcn/ui)
    hooks/                  # hooks de cliente reutilizáveis
    types/                  # tipos gerados do banco
supabase/
  migrations/
  seed.sql                  # dados fictícios só para desenvolvimento
tests/
  e2e/                      # Playwright
    rls/                    # testes de isolamento entre usuários
eslint-rules/               # regras ESLint próprias (module-boundaries) + testes
scripts/                    # scripts de desenvolvimento (ex.: test-timezones.mjs)
```
