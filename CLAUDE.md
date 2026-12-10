# MeuFinanceiro — Regras de Desenvolvimento

Aplicação web de gestão financeira pessoal: receitas, despesas, contas bancárias, cartões de crédito,
parcelamentos, investimentos, orçamentos, metas, relatórios e inteligência financeira.

> **Status:** arquitetura aprovada. Etapa 2 (ambiente) concluída. Nenhuma funcionalidade
> financeira foi implementada ainda. Não trate nenhuma funcionalidade como existente até que
> esteja no repositório.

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
- Toda aritmética monetária passa por `src/shared/lib/money.ts`. Formatação só na camada de UI (`Intl.NumberFormat('pt-BR', { currency: 'BRL' })`).
- Divisão de parcelas: distribuir o resto em centavos (ex.: R$ 100,00 / 3 = 33,34 + 33,33 + 33,33). A soma das parcelas deve sempre bater com o total — cobrir com teste.
- Moeda padrão BRL; armazenar o código da moeda (`currency`) nas tabelas que movimentam valor, para permitir multimoeda no futuro.

### Datas

- Fuso de referência: `America/Sao_Paulo`. Timestamps em `timestamptz`; datas de competência (vencimento, data da transação) em `date`.
- Distinguir **data da transação** de **data de competência/fatura** (essencial para cartão de crédito).

### Segurança

- RLS habilitada em todas as tabelas com `user_id`; política padrão `user_id = auth.uid()`. Nenhuma tabela nova sem política.
- A `service_role` key nunca vai para o cliente nem para variáveis `NEXT_PUBLIC_*`.
- Toda entrada externa (formulário, Server Action, rota de API) é validada com Zod no servidor.
- Segredos apenas em `.env.local` (não versionado). Manter `.env.example` atualizado, sem valores reais.
- Não registrar em log dados financeiros ou pessoais (valores, descrições, e-mails).
- Dados enviados a serviços de IA devem ser mínimos e agregados; nunca enviar credenciais ou identificadores pessoais.

### Arquitetura

- Organização por **módulo de domínio** em `src/modules/<modulo>/`. Um módulo não importa internals de outro; usa apenas o que ele exporta em `index.ts`.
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
- Histórico em `audit_log` (trigger, `jsonb` old/new) + exclusão lógica (`deleted_at`).
- Duplicidade na importação: `FITID` (OFX) ou impressão digital (data + valor + descrição
  normalizada + conta).

## Etapas

1 planejamento ✅ · 2 ambiente ✅ · 3 estrutura inicial · 4 identidade visual · 5 banco + auth ·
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
| `npm test`             | Vitest (testes unitários em `src/**/*.test.ts`)           |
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
```
