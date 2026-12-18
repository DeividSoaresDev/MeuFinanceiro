# MeuFinanceiro — Regras de Desenvolvimento

Aplicativo **pessoal** de controle de receitas e despesas: simples, moderno, responsivo (celular e
computador), com dados na nuvem e protegido por login. Responde a três perguntas:

1. Quanto recebi neste mês? 2. Quanto gastei neste mês? 3. Quanto sobrou, considerando o que foi
   registrado?

Não é um sistema bancário, empresarial nem de patrimônio. Simplicidade e confiabilidade vêm antes
de qualquer funcionalidade nova.

> **Status (2026-12-14):** Etapas 2 e 3 **aprovadas**. **Etapa 4 concluída**: limite de
> tentativas (auth), CSP/HSTS/COOP, auditoria WCAG 2.2 A/AA com axe em todas as telas (temas
> claro e escuro), cadastro com confirmação e recuperação de senha contra o Auth real, gráficos
> sob demanda. Passando: `npm run check` (42 arquivos, 723 testes), `test:tz` (4 fusos),
> `test:e2e` e `test:e2e:prod` (40), `test:e2e:real:prod` (28 + 1 pulado de propósito) e
> `npm run build`; `supabase db advisors`/`issues` sem problemas de segurança. **Etapa 5:
> publicado** em https://meufinanceiro-chi.vercel.app (Vercel Hobby, `gru1`, deploy pelo CLI)
> com o Supabase de produção `MeuFinanceiro-Prod` (`bylvhjvssxuwtqhiztkj`, gratuito,
> sa-east-1; ref e senha do banco em `.env.prod.local`). Migrações aplicadas após dry-run, Auth
> configurado, `test:e2e:prod-url` 40/40, logs sem 5xx. **Novo deploy em 2026-12-15** (commit
> `a4beb5c`: botões em relevo e fundo de cédula nas telas de acesso, com a correção do proxy para
> `.webm`/`.mp4`), e de novo com `5612903` (palco de boas-vindas em entrar e criar conta):
> `test:e2e:prod-url` 40/40 contra a URL publicada, mídias servidas com 200;
> antes, `check` (723), `test:e2e`/`test:e2e:prod` (40) e `test:e2e:real:prod` (28 + 1 pulado)
> passando. **Deploy em 2026-12-16** (commit `4949cb9`, redesign "extrato de banco privado"):
> `check` (723), `test:e2e` (40) e `test:e2e:real:prod` (28 + 1 pulado) antes;
> `test:e2e:prod-url` 40/40 depois; vídeos removidos (imagem estática servida com 200). **Novo deploy em 2026-12-16** (commit
> `0781680`: movimentações sem ícones, alvos de 44 px, tema no palco, sem guilloché): `check`
> (723), `test:e2e` (40) e `test:e2e:real:prod` (28 + 1 pulado) antes; `test:e2e:prod-url` 40/40
> depois. **Deploy em 2026-12-17** (commit `15ca21d`: abertura em vídeo e paleta "cédula"):
> `check` (723), `test:e2e` (52) e `test:e2e:real:prod` (28 + 1 pulado) antes;
> `test:e2e:prod-url` 52/52 depois, vídeos e imagens de `/intro/` servidos com 200. **Deploy em 2026-12-17**
> (commit `5773e89`: lançamento por voz, IA desligada): `check` (793), `test:e2e` (52) e
> `test:e2e:real:prod` (34 + 1 pulado; voz com axe depois, 8/8) antes; `test:e2e:prod-url` 52/52
> depois, `Permissions-Policy` com `microphone=(self)` no ar. Falta: conferir à mão cadastro,
> e-mails e funcionalidades logadas em produção; modelos de e-mail próprios exigem SMTP
> (ver `docs/DEPLOY.md`). Repositório remoto **privado** no GitHub desde 2026-12-15:
> https://github.com/DeividSoaresDev/MeuFinanceiro (`origin`, `main`). A Vercel não está ligada
> a ele: o deploy continua pelo CLI.
> Máquina com disco quase cheio (1,5–2,7 GB livres; o pagefile cresce com a memória): rodar os
> E2E reais de preferência com `test:e2e:real:prod`.
> **Supabase de desenvolvimento:** projeto `MeuFinanceiro`, ref `mfeiuavpnmtgrdnnxskz`
> (organização MeuFinanceiro, sa-east-1, PostgreSQL 17), vinculado pelo CLI. As seis migrações
> foram aplicadas em 2026-12-12 (`db push`, sem erros; RLS, políticas e gatilhos conferidos no
> catálogo). `.env.local` aponta para ele. O projeto antigo `MeuFinanceiro-Dev`, de outra conta,
> **não é usado**. Auth ajustado pelo painel (Site URL, URL de redirecionamento
> `/auth/confirmar`, senha mínima 10, confirmação de e-mail; "Require current password"
> desligado, pois a redefinição de senha não tem a senha atual). Os E2E reais fazem login pela
> tela contra o Auth real (usuários `@meufinanceiro.test` criados e apagados pela Admin API a
> cada execução). Ainda não: modelos de e-mail do repositório no remoto; cadastro com
> confirmação por e-mail e recuperação de senha testados ponta a ponta (dependem de e-mail
> real). Não trate nenhuma funcionalidade como existente até que esteja no repositório.

## Regra fundamental: sem saldo bancário

O app trabalha **exclusivamente** com receitas e despesas registradas pelo usuário.

- **Resultado do mês = receitas registradas do mês − despesas registradas do mês.** Nada mais
  entra nessa conta. Ele representa só a diferença entre os lançamentos do período.
- **Nunca** exibir, calcular ou modelar: saldo bancário, saldo em conta, saldo disponível,
  dinheiro disponível, patrimônio, saldo consolidado, contas bancárias, carteiras, cartões de
  crédito, faturas, limites de crédito, parcelamentos, investimentos ou importação de extratos.
- Vocabulário da interface: **Receitas do mês**, **Despesas do mês**, **Resultado do mês**,
  **Gastos por categoria**, **Limite restante do orçamento**.
- O teste `src/vocabulary.test.ts` falha se termos proibidos aparecerem em `src/`.
- Não inventar informações financeiras: toda tela mostra só o que o usuário registrou. Dados
  fictícios só em testes e no `seed.sql` de desenvolvimento, nunca apresentados como reais.

## Escopo funcional

- **Painel:** receitas, despesas e resultado do mês; gráfico receitas × despesas; gastos por
  categoria; últimas movimentações; comparação com o mês anterior.
- **Movimentações:** registrar, editar e excluir (com confirmação) receitas e despesas — valor,
  descrição, categoria e data; busca; filtros por período, categoria e tipo. Cadastro rápido,
  pensado primeiro para o celular, também por voz (ver "Lançamento por voz").
- **Categorias:** iniciais criadas no cadastro (despesas: Alimentação, Transporte, Moradia,
  Saúde, Lazer, Compras, Assinaturas, Educação, Outros; receitas: Salário, Renda extra, Serviços,
  Outros); criar, editar, reordenar e arquivar personalizadas.
- **Planejamento:** limite mensal por categoria de despesa — limite, gasto, restante, percentual,
  aviso perto do limite (80%) e ultrapassado (100%).
- **Histórico:** meses anteriores, filtros por mês e categoria, comparação de períodos, evolução
  das despesas, categorias com maiores gastos.

## Stack

| Camada                  | Tecnologia                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Linguagem               | TypeScript em modo `strict` (sem `any` implícito)                                      |
| Framework               | Next.js 16 (App Router) — monólito modular, Server Components + Server Actions         |
| UI                      | Tailwind CSS + shadcn/ui (Radix), Recharts para gráficos                               |
| Formulários / validação | React Hook Form + Zod (o mesmo schema valida cliente e servidor)                       |
| Banco                   | PostgreSQL gerenciado pelo Supabase                                                    |
| Autenticação            | Supabase Auth (e-mail/senha) via `@supabase/ssr`; sem MFA nesta versão                 |
| Autorização             | Row Level Security (RLS) no Postgres — obrigatória em toda tabela com dados do usuário |
| Migrações               | Supabase CLI (`supabase/migrations/*.sql`), versionadas no git                         |
| Testes                  | Vitest (unitário, banco com PGlite), Playwright (E2E desktop + celular)                |
| Qualidade               | ESLint + Prettier, `tsc --noEmit`                                                      |
| Gerenciador de pacotes  | npm                                                                                    |

## Regras permanentes

### Dinheiro e números

- **Valores monetários são inteiros em centavos** (`bigint` no banco, `number` inteiro no TS).
  Nunca `float`/`real`/`double`.
- Toda aritmética monetária passa por `src/shared/lib/money.ts`. Formatação só na camada de UI
  (`formatMoney`, `Money`).
- O tipo `Cents` é "marcado": um `number` solto não compila onde se espera centavos. Valores
  vindos de fora (banco, formulário) entram por `toCents`/`parseMoney`, que validam. Nunca
  `parseFloat`, `toFixed` ou divisão por 100 para obter valores.
- Moeda BRL; a coluna `currency` existe nas movimentações para não fechar a porta a outra moeda,
  mas a interface é só BRL.
- Somas e o resultado do mês são calculados a partir dos lançamentos (view ou consulta), nunca
  guardados nem editados à mão.

### Datas

- Fuso de referência: `America/Sao_Paulo`. Timestamps em `timestamptz`; data da movimentação em
  `date`.
- Datas de calendário são `IsoDate` (`YYYY-MM-DD`) e meses são `YearMonth` (`YYYY-MM`), em
  `src/shared/lib/dates.ts`. Nunca usar `Date` para elas.
- "Hoje" é sempre `todayInAppTimeZone()`, nunca `new Date()` formatado: o servidor roda em UTC.
- A aritmética de calendário é inteira (sem `Date`, sem fuso). `date-fns`/`@date-fns/tz` só
  convertem instante → data em São Paulo (e, na UI, exibição em pt-BR).
- `npm run test:tz` roda a suíte em 4 fusos (São Paulo, UTC, Nova York, Chatham).

### Segurança

- RLS em todas as tabelas; políticas `to authenticated` com `(select auth.uid()) = user_id`.
  Nenhuma tabela nova sem política. Cada usuário vê só as próprias movimentações, categorias e
  limites.
- A `service_role` key nunca vai para o cliente nem para variáveis `NEXT_PUBLIC_*` (o app não a
  usa).
- Toda entrada externa (formulário, Server Action, rota) é validada com Zod no servidor.
- Segredos apenas em `.env.local` (não versionado). `.env.example` atualizado, sem valores reais.
- Não registrar em log dados financeiros ou pessoais (valores, descrições, e-mails).
- O app lê só as variáveis da lista de `src/secrets-boundary.test.ts` (URL e chave publicável do
  Supabase, `APP_URL` e, só no servidor, `VOICE_AI_FALLBACK` e `ANTHROPIC_API_KEY` do lançamento
  por voz). A chave administrativa existe só em `.env.e2e.local`, lida pelo setup/teardown dos
  E2E reais (`tests/e2e/real/support.ts`), nunca pelo app.
- Links dos e-mails do Auth usam `APP_URL` (obrigatória em produção), nunca o cabeçalho Host.
- Usuários de teste só pela Admin API do Auth (`auth.admin.createUser/deleteUser`), nunca por
  SQL em `auth.*`.

### Arquitetura

- Organização por **módulo de domínio** em `src/modules/<modulo>/`: `auth`, `categories`,
  `transactions` (inclui totais do mês, histórico e comparações) e `budgets`. Um módulo só usa o
  que outro exporta em `index.ts` (verificado pelo lint, ver "Fronteiras entre módulos").
- Regras de negócio e cálculos em `domain/` como funções puras, com teste unitário.
- Acesso a dados somente em `infrastructure/` (repositórios). UI nunca chama o banco.
- Server Actions em `application/`: validar → autorizar (`requireUser`) → domínio/repositório →
  revalidar.
- Exclusão de movimentação é **definitiva**, sempre com confirmação na interface; o registro
  anterior fica em `audit_log`. Categoria em uso não é apagada: é **arquivada**.

### Banco de dados

- Toda mudança de schema é uma nova migração SQL; nunca editar uma migração já aplicada (as seis
  de `20261210…` estão aplicadas no Supabase de desenvolvimento desde 2026-12-12).
- Nomes em inglês, `snake_case`, tabelas no plural. Textos de interface em português.
- Chaves `uuid`; toda tabela com `created_at`/`updated_at`; tabelas de usuário com `user_id`.
- Restrições no banco (`check`, `foreign key`, `not null`) além da validação Zod.
- Após alterar o schema, atualizar `src/shared/types/database.types.ts` (escrito à mão até a
  Etapa 2/5, quando passa a ser gerado pelo CLI).

### Código

- Componentes e arquivos em inglês; textos exibidos em português (pt-BR).
- Sem dependências novas sem justificativa; preferir o que a stack já oferece.
- Funções de domínio com teste unitário; fluxos críticos (lançar, editar e excluir movimentação,
  definir limite) com teste E2E.
- Antes de concluir uma tarefa: `npm run check` deve passar.

### Processo

- Cinco etapas; cada uma termina com entrega verificável, testes e **aprovação explícita** do
  usuário antes da seguinte.
- Não desenvolver nada fora do escopo acima. Não inventar dados, telas ou funcionalidades.
- Commits pequenos e descritivos; nunca commitar `.env*` (exceto `.env.example`).
- Pedir aprovação antes de decisões envolvendo credenciais, custos, serviços externos, deploy ou
  ações destrutivas.

## Decisões aprovadas

- **2026-12-09:** Supabase remoto no plano gratuito (sem Docker); git local; publicação na Vercel;
  sem API de IA.
- **2026-12-10 (novo escopo):** remover `/identidade-visual` e o módulo de cartões (incluindo
  `splitInstallments`); limites por categoria **recorrentes até serem alterados**, sem alterar
  meses anteriores; Supabase de desenvolvimento só no início da Etapa 2, com autorização
  específica; exclusão definitiva de movimentações com confirmação e registro no `audit_log`;
  sem MFA nesta versão.
- **2026-12-12:** Supabase de desenvolvimento em conta nova: projeto `MeuFinanceiro`
  (`mfeiuavpnmtgrdnnxskz`); migrações aplicadas com autorização. O `MeuFinanceiro-Dev`
  (`nsptkwvcpjebbpmirsgd`, conta antiga) não deve ser usado, alterado, vinculado nem excluído.
- **2026-12-14:** Etapas 2 e 3 **aprovadas**. Autorização para executar as Etapas 4 e 5 até a
  publicação sem pedir aprovação entre etapas: correções, segurança, testes, commits, push,
  configuração e deploy nas contas já disponíveis. Continuam proibidos: custos (planos pagos,
  domínio, serviços contratados), exclusão de dados reais ou de projetos, reset de banco, uso do
  projeto antigo, segredos no Git ou no navegador. Migrações de produção só aditivas, após
  inspeção e dry-run. Credencial ausente: não contornar; seguir com o resto e relatar.
- **2026-12-17:** lançamento por voz pedido pelo usuário. Fallback com IA (Anthropic, Claude Haiku
  5.5) permitido como **opcional e desligado por padrão** (exceção à decisão de 2026-12-09):
  ligá-lo em produção tem custo e exige aprovação do usuário e a chave dele.

## Modelo de dados

| Tabela         | Conteúdo                                                                              |
| -------------- | ------------------------------------------------------------------------------------- |
| `profiles`     | 1:1 com `auth.users`; nome de exibição e moeda padrão                                 |
| `categories`   | `kind` (`income`/`expense`), nome, ícone, ordem, `archived_at`                        |
| `transactions` | `kind`, `amount` (centavos > 0), descrição, `category_id`, `occurred_on` (`date`)     |
| `budgets`      | limite de uma categoria de despesa **a partir de** um mês (`starts_month`, `YYYY-MM`) |
| `audit_log`    | histórico append-only (old/new em `jsonb`) de toda alteração, escrito só por trigger  |

- A categoria da movimentação é do mesmo usuário **e do mesmo tipo**: FK composta
  `(category_id, user_id, kind) → categories (id, user_id, kind)`.
- Limites: o limite de um mês é a linha com o maior `starts_month` ≤ mês (`amount` nulo =
  "sem limite a partir daqui"). Mudar um limite cria/ajusta a linha do mês atual ou futuro; o
  banco **recusa** inserir, alterar ou apagar linhas de meses anteriores ao mês atual (São
  Paulo), então meses passados nunca mudam.
- Totais por mês, tipo e categoria vêm da view `monthly_category_totals` (`security_invoker`).

## Identidade visual

- Direção "extrato de banco privado" (2026-12-16; o papel-moeda segue como conceito, com
  execução contida). Paleta "cédula" (2026-12-17, tirada do vídeo de abertura): papel `#f4f7f7`,
  superfícies `#fcfdfd`, tinta `#0e191d`, grafite `#55636a`, réguas `#dde5e6`, verde-cédula
  `#0a7563` como acento raro; tema escuro ardósia `#0a1013`, texto `#e6ecec`, acento menta
  `#56c9a6`. Receita (`positive`) é um verde-folha distinto do verde da marca; o antigo anil
  ficou só como `--chart-4`. Contraste AA conferido nos dois temas. Tokens em
  `src/app/globals.css`; usar sempre os tokens (`bg-card`, `text-positive`…), nunca hex.
- **Uma única superfície com caixa por tela no painel: o Resultado do mês.** O resto é
  tipografia e réguas finas (`Panel variant="plain"`); o título da seção é o link (`href`), sem
  "Ver X →" nem subtítulos redundantes.
- Fontes: IBM Plex Sans (400/500/600) em tudo, inclusive títulos de página; Bodoni Moda só no
  número do Resultado do mês e na marca, nunca em tamanhos pequenos. O guilloché foi removido
  (2026-12-16): o cartão de Resultado não tem ornamento; o conceito de cédula fica na marca, na
  Bodoni e na gravura do palco de entrar. Movimentações sem ícone de categoria (o ícone segue só
  onde é o próprio dado: escolha e gestão de categorias). Alvos de toque ≥ 44 px no celular.
- Movimento: nenhuma animação automática, exceto a entrada única do Resultado
  (`animate-enter`); esqueletos estáticos com a forma do conteúdo. Estados vazios só com texto
  de orientação ("Lance sua primeira despesa"), sem ícone. Ação de criar: sempre "Lançar".
- Ícones só onde carregam significado (estados, alertas, tema, navegação de mês); navegação
  lateral e inferior só em texto, com fio verde (`primary`) no item ativo.
- Cor nunca é o único sinal: sinal +/−, ícone ou texto sempre junto. Vermelho só para o que exige
  atenção (limite ultrapassado, erro, resultado negativo).
- Valores: componente `Money` (sinal U+2212; tons `neutral`, `flow` e `result`);
  `formatMoneyCompact` só em eixos e espaços estreitos.
- Gráficos (`src/shared/ui/charts`): paleta `--chart-1..4` em ordem fixa, validada para
  daltonismo; sem grade nem legenda separada (séries nomeadas no título com `SeriesKey` e
  rótulos diretos; período atual em cor cheia, os outros atenuados); tabela de dados acessível; o desenho (Recharts, `*-plot.tsx`) é carregado sob demanda e só no cliente
  (`next/dynamic` com `ssr: false`), com esqueleto do mesmo tamanho.
- Ícones de categoria monocromáticos (`CategoryIcon`, módulo `categories`).
- Botões (`shared/ui/button.tsx`): verde-cédula chapado com borda de 1 px e anel de foco deslocado;
  secundários com borda `input`. Sem gradiente, brilho interno nem sombra colorida.
- Telas de acesso: entrar e criar conta (`(auth)/(welcome)`): palco escuro (classe `dark`
  local) com o último quadro do vídeo de abertura em imagem estática (`BanknoteBackdrop`,
  `public/intro/cedula-final.jpg`), uma única saudação ("Boas-vindas ao MeuFinanceiro") e as três
  perguntas. Abertura em vídeo (`shared/ui/intro-video.tsx` + `IntroBootScript` no `<head>`): só
  em `/`, `/entrar` e `/cadastro`, uma vez por aba (`sessionStorage` `mf-intro-vista`), pulada com
  "reduzir movimento" ou economia de dados; ao fim encolhe até o palco (`data-intro-target`). É a
  única animação automática além do Resultado. Os testes e2e rodam com `reducedMotion: "reduce"`
  para não ter o vídeo por cima; `tests/e2e/intro.spec.ts` cobre a abertura.
  Recuperar e redefinir senha (`(auth)/(simple)`): cartão central sobre o papel liso. Arquivo estático novo com extensão fora do
  `matcher` de `src/proxy.ts` é redirecionado para o login: incluir a extensão lá.
- Tema claro/escuro/sistema (`ThemeScript` + `ThemeToggle`, chave `mf-theme`).
- Celular primeiro: navegação inferior com botão de lançamento; lateral no desktop.

## Lançamento por voz

- **Fluxo:** "Lançar por voz" (`VoiceEntryButton`, ícone de microfone próprio no traço da marca) fica
  ao lado de "Lançar" na navegação lateral e na inferior e no topo de `/movimentacoes/nova`. Ouve
  uma frase (Web Speech API, `pt-BR`, resultados parciais ao vivo, para no silêncio), manda o
  texto à Server Action `interpretSpokenEntry` e abre `/movimentacoes/nova` preenchido, com
  "Você disse: …" e os campos vazios ou supostos destacados. **Nunca salva sozinho:** grava só
  em "Salvar", pelo `createTransactionAction` de sempre; depois aparece "Despesa de R$ 35,00 em
  Mercado lançada.".
- **Interpretação:** `parseSpokenEntry` (`transactions/domain`, função pura com testes) acha valor
  (algarismos, "R$ 1.200", "35 reais e 90 centavos", por extenso até milhões; termina em
  `parseMoney`), tipo (verbos; sem verbo, despesa), data (hoje, ontem, anteontem, "dia 12",
  "12/11") e categoria (nome das categorias do usuário sem acento, depois sinônimos de
  `SPOKEN_CONCEPTS`). Com vários números sem moeda, o valor fica vazio (ambíguo). A descrição é
  a frase limpa (até 120).
- **Rascunho:** vai do botão ao formulário pelo `sessionStorage` da aba (`mf-rascunho-voz`),
  nunca pela URL (a frase tem valores; URLs vão para histórico e logs).
- **IA (opcional):** com `VOICE_AI_FALLBACK=on` e `ANTHROPIC_API_KEY` no servidor, quando falta
  valor ou categoria, `guessSpokenEntry` (`transactions/infrastructure`, SDK oficial
  `@anthropic-ai/sdk`, só no servidor) pergunta ao `claude-haiku-5-5` com uma ferramenta
  estrita. Envia só a frase e os nomes das categorias; 4 s de limite, sem novas tentativas; até
  20 chamadas por usuário por hora (`AttemptLimiter`, em `src/shared/lib`). Em erro, segue com o
  que a função local achou. `mergeSpokenGuess` confere tudo que a IA devolve.
- **Navegadores:** reconhecimento de voz em Chrome, Edge e Safari (desktop e celular, com
  `webkitSpeechRecognition`); o áudio vai para o serviço de voz do navegador (Google ou Apple), não
  para o app, e o painel avisa isso. Chrome precisa de internet para reconhecer. Firefox e
  navegadores sem a API: o botão abre um campo de texto com o mesmo fluxo. Microfone liberado só
  para o próprio app (`Permissions-Policy: microphone=(self)`). Os E2E simulam o
  `SpeechRecognition` (`tests/e2e/real/voice.spec.ts`); o reconhecimento real precisa de teste à
  mão num aparelho.

## Banco e autenticação

### Migrações (`supabase/migrations/`)

- `…_foundation.sql`: privilégios padrão de `public` revogados para `anon`/`authenticated`;
  esquema `private` (sem USAGE para a API) com `guard_row_metadata()` (datas controladas pelo
  banco; `id`/`user_id` imutáveis) e `audit_row_change()`; `audit_log` append-only. **O cabeçalho
  documenta o padrão obrigatório de toda tabela de usuário.**
- `…_profiles.sql`: perfil criado no cadastro (`private.handle_new_user`); UPDATE só de
  `display_name`/`default_currency`.
- `…_categories.sql`: categorias com tipo imutável e nome único entre as ativas; as iniciais
  são criadas no cadastro (`private.create_default_categories`, igual a
  `categories/domain/default-categories.ts`).
- `…_transactions.sql`: movimentações com FK composta de categoria (mesmo usuário e tipo);
  exclusão definitiva, auditada.
- `…_budgets.sql`: limites a partir de um mês; `private.guard_budget_history` recusa mexer em
  meses anteriores; view `monthly_category_totals`.
- `…_transaction_search.sql`: `public.filtered_transactions` (única definição dos filtros da
  lista) e `public.transaction_totals` (somas no banco; o PostgREST corta em 1000 linhas),
  SECURITY INVOKER, só `authenticated`.
- Componente cliente só usa `import type` do `index.ts` de outro módulo: o índice exporta
  código de servidor (repositórios), que não pode entrar no pacote do navegador.
- Funções em `private`, `set search_path = ''`, `revoke all … from public`; nenhuma SECURITY
  DEFINER em `public`. Exclusão da conta apaga tudo em cascata (LGPD).

### Testes de banco (`tests/db`, rodam no `npm test`)

- PGlite (PostgreSQL em WASM) + `supabase-stub.sql`; `asUser`/`queryAs` executam como o PostgREST.
- `security-invariants.test.ts`: verificações no catálogo que valem para toda tabela/view futura,
  cada uma com controle negativo.
- **Limitações** em `tests/db/README.md` (PG 19 × 17, superusuário, sem PostgREST/Auth real).
  Teste verde aqui não substitui os testes contra o Supabase real.

### Autenticação

- E-mail/senha, confirmação de e-mail, senha de 10 caracteres a 72 bytes (`supabase/config.jsonc`
  e `auth/schemas.ts`, mantenha iguais). Sessão persistente por cookie (renovada pelo proxy).
- `src/shared/lib/supabase/`: `env.ts`, `server.ts` (`cookies()` antes do env, por causa de Cache
  Components), `proxy.ts`, `cookie-options.ts` (cookies **httpOnly**: não existe cliente de
  navegador; se um dia for preciso, revisar).
- `src/proxy.ts`: renova a sessão e redireciona de forma otimista (negar por padrão,
  `auth/domain/route-access.ts`). Barreira real: `requireUser()` (`getClaims()`) em toda
  página/Server Action logada; por último, a RLS.
- Cache Components: leitura de sessão ou `searchParams` sempre dentro de `<Suspense>`.
- Respostas neutras no cadastro e na recuperação; erros do Auth em pt-BR; `?next=` passa por
  `safeRedirectPath`. `/auth/confirmar` aceita `token_hash` e `code`.

### Proteções de produção (decididas na Etapa 4)

- **Limite de tentativas** (`auth/application/auth-throttle.ts`, janela deslizante em memória por
  instância): login 30/15 min por IP e 8 falhas/15 min por e-mail (acerto zera); cadastro 5/h
  por IP; recuperação 5/h por IP e 3/h por e-mail. IP de `x-real-ip`/`x-forwarded-for` (Vercel).
  Aproximado entre instâncias; o limite do Supabase Auth continua por trás. CAPTCHA (Turnstile)
  não ligado: exige conta Cloudflare; ligar no Supabase Auth se o cadastro abrir ao público.
- **CSP sem nonce** (`shared/lib/security-headers.ts`): o Next 16 documenta nonce como
  incompatível com Partial Prerendering. Só `'self'` (+ `'unsafe-inline'` para scripts/estilos
  inline do Next, ThemeScript e Recharts), `connect-src 'self'` (o navegador não fala com o
  Supabase), `object-src 'none'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`. HSTS
  só em produção. Qualquer recurso externo novo exige mudar a CSP e o teste dela.
- `APP_URL` http só é aceita em produção para localhost (build local com `next start`).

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
`import()` dinâmico. A API pública de um módulo é **somente** o que seu `index.ts` exporta.

## Etapas

Histórico anterior (planejamento, ambiente, núcleo técnico, identidade visual, fundação do banco
e autenticação) foi concluído e é reaproveitado. Novo planejamento:

1. **Reestruturação e preparação** — escopo documentado, remoções, banco completo testado no
   PGlite, casca da navegação. _(concluída)_
2. **Controle financeiro** — lançar, editar, excluir; categorias; lista com busca e filtros;
   Supabase de desenvolvimento (com autorização). _(concluída, verificada no Supabase real e
   aprovada em 2026-12-14)_
3. **Painel e planejamento** — painel do mês, gráficos, comparação, limites por categoria,
   histórico. _(concluída, verificada no Supabase real e aprovada em 2026-12-14)_
4. **Finalização e testes** — E2E completos, isolamento real entre usuários, acessibilidade,
   desempenho, segurança. _(concluída em 2026-12-14)_
5. **Publicação** — Supabase de produção, migrações, Auth, tipos gerados, Vercel, testes reais
   entre dispositivos. _(em andamento: ver `docs/DEPLOY.md`)_

## Comandos

| Comando                              | O que faz                                                  |
| ------------------------------------ | ---------------------------------------------------------- |
| `npm run dev`                        | Servidor de desenvolvimento (http://localhost:3000)        |
| `npm run lint`                       | ESLint                                                     |
| `npm run typecheck`                  | `next typegen` + `tsc --noEmit`                            |
| `npm run format:check`               | Prettier (verificação); `npm run format` corrige           |
| `npm test`                           | Vitest (`src/**`, `eslint-rules/`, `tests/db/` com PGlite) |
| `npm run test:tz`                    | Suíte unitária em 4 fusos horários                         |
| `npm run test:e2e`                   | Playwright (desktop + celular), sobe o `next dev` sozinho  |
| `npm run test:e2e:real`              | E2E contra o Supabase de desenvolvimento (usuários A e B)  |
| `npm run test:e2e:prod`              | E2E locais contra o build de produção (`next start`)       |
| `npm run test:e2e:real:prod`         | E2E reais contra o build de produção                       |
| `npm run test:e2e:prod-url -- <url>` | E2E públicos (sem conta) contra a URL publicada            |
| `npm run check`                      | lint + typecheck + formatação + testes unitários           |
| `npx supabase migration new <nome>`  | Cria migração vazia (local; nada remoto)                   |

## Ambiente

- Windows 10, Node 24, npm 11, git. Docker **não** instalado. Supabase CLI 3 via `npx`
  (configuração em `supabase/config.jsonc`). Comandos com `--remote` exigem aprovação. No CLI 3
  os comandos miram o banco local por padrão (passar `--remote`); leitura de SQL remoto com
  `npx supabase db query --remote --read-only`. `config push` envia **todo** o `config.jsonc`
  (inclui pooler e storage com valores de desenvolvimento local): rodar `config diff` antes e
  não usar sem revisão.
- Projeto em `C:\Projetos\MeuFinanceiro`, **fora do OneDrive**.
- Next.js 16: antes de escrever código de framework, consultar `node_modules/next/dist/docs/`
  (ver `AGENTS.md`).
- Avisos `ERESOLVE` no `npm install` vêm de plugins do `eslint-config-next`; o lint funciona.

## Estrutura de pastas

```
src/
  app/                      # rotas (Next.js App Router) — finas, delegam aos módulos
    (auth)/                 # entrar, cadastro, recuperar-senha, redefinir-senha
    (app)/                  # área logada: painel, movimentacoes, historico, planejamento, categorias
    auth/confirmar/         # route handler dos links de e-mail do Supabase Auth
  proxy.ts                  # Next 16 (antigo middleware): sessão + redirecionamento otimista
  vocabulary.test.ts        # barra termos proibidos (saldo, patrimônio…) em src/
  modules/
    auth/ categories/ transactions/ budgets/
      domain/ application/ infrastructure/ ui/ schemas.ts index.ts
  shared/
    lib/                    # money, dates, supabase clients, utils
    ui/                     # componentes genéricos (shadcn/ui, Money, gráficos…)
    types/                  # database.types.ts (escrito à mão até gerar com o CLI)
supabase/
  config.jsonc  migrations/  templates/  seed.sql
tests/
  db/                       # migrações + RLS no PGlite (Vitest)
  e2e/                      # Playwright
eslint-rules/               # regra module-boundaries + testes
scripts/                    # test-timezones.mjs
```
