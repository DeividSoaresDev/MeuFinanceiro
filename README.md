# MeuFinanceiro

Controle pessoal de receitas e despesas (Next.js 16 + TypeScript + Supabase). Responde a três
perguntas: quanto recebi neste mês, quanto gastei e quanto sobrou, considerando só o que foi
registrado. Não é app bancário: não há saldo em conta, cartões, investimentos nem importação de
extratos.

Regras, decisões de arquitetura e etapas: [`CLAUDE.md`](./CLAUDE.md).

## Funcionalidades

- **Painel:** receitas, despesas e resultado do mês (com comparação com o mesmo período do mês
  anterior), receitas × despesas dos últimos 6 meses, gastos por categoria, limites do mês e
  últimas movimentações.
- **Movimentações:** lançar, editar e excluir (com confirmação) receitas e despesas; busca e
  filtros por período, categoria e tipo; totais do período.
- **Categorias:** iniciais criadas no cadastro; criar, editar, reordenar, arquivar, restaurar.
- **Planejamento:** limite mensal por categoria de despesa, recorrente até ser alterado; gasto,
  limite restante, percentual e avisos de 80% e 100%. Meses anteriores nunca mudam.
- **Histórico:** 3, 6 ou 12 meses, filtro por categoria, evolução das despesas, mês a mês,
  categorias com maiores gastos e comparação entre dois meses.

## Requisitos

- Node.js 24+ e npm 11+ (Docker não é necessário).
- Um projeto Supabase com as migrações de `supabase/migrations/` aplicadas.

## Primeiros passos

```bash
npm install
npx playwright install chromium   # navegador para os testes E2E
cp .env.example .env.local        # URL e chave publicável do projeto Supabase de desenvolvimento
npm run dev                       # http://localhost:3000
```

Sem `.env.local` o app abre como visitante (páginas públicas; login avisa que falta configurar).

## Verificações

```bash
npm run check          # lint + typecheck + formatação + testes unitários e de banco (PGlite)
npm run test:tz        # testes unitários em 4 fusos horários
npm run test:e2e       # E2E sem banco (desktop e celular), inclui axe (WCAG A/AA) e cabeçalhos
npm run test:e2e:real  # E2E contra o Supabase de desenvolvimento (ver tests/e2e/real/README.md)
npm run build          # build de produção

# As mesmas suítes contra o build de produção (next build + next start): CSP, HSTS e cookies
# Secure de produção. Recomendado nesta máquina: usa menos memória que o next dev.
npm run test:e2e:prod
npm run test:e2e:real:prod
# Depois de publicar: E2E públicos (sem conta, sem e-mail) contra a URL publicada.
npm run test:e2e:prod-url -- https://<projeto>.vercel.app
```

Os testes de banco rodam as migrações num PostgreSQL em WASM (PGlite), um arquivo por vez para
caber em 8 GB de RAM. Limitações em [`tests/db/README.md`](./tests/db/README.md): passar aqui não
substitui os testes contra o Supabase real.

O que os testes cobrem, além das funcionalidades: acessibilidade automática (axe-core, WCAG 2.2
A/AA, temas claro e escuro, em todas as telas públicas e logadas, com dados, diálogo e 404),
teclado (login, atalho "Pular para o conteúdo"), nenhuma rolagem horizontal em 360 px, nenhum
erro de console nem violação da CSP, isolamento entre usuários pela API e pela interface,
cadastro com confirmação e recuperação de senha contra o Auth real (o link é gerado pela Admin
API: a entrega do e-mail em si só pode ser conferida à mão, ver `docs/DEPLOY.md`).

## Banco de dados

- Migrações em `supabase/migrations/`, aplicadas com o Supabase CLI (`npx supabase db push
--remote`) num projeto vinculado (`npx supabase link --project-ref <ref>`). Nunca editar uma
  migração já aplicada: crie outra (`npx supabase migration new <nome>`).
- RLS em todas as tabelas; o app só usa a chave publicável e a sessão do usuário.
- Modelos de e-mail do Auth em `supabase/templates/` (assuntos em `supabase/config.jsonc`). Num
  projeto hospedado eles precisam ser colados no painel (Authentication → Emails).

## Publicação (Supabase de produção + Vercel)

Roteiro completo, com comandos e verificações: [`docs/DEPLOY.md`](./docs/DEPLOY.md). Resumo:

1. **Supabase de produção** em projeto separado (`MeuFinanceiro-Prod`), migrações com dry-run,
   Auth (Site URL, redirect `/auth/confirmar`, confirmação de e-mail, senha mínima 10), modelos
   de e-mail de `supabase/templates/` e, para cadastros de outras pessoas, SMTP próprio.
2. **Vercel** (Hobby, domínio `*.vercel.app`, região `gru1`): só `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `APP_URL` (https). **Nunca** a secret/service_role key.
3. **Depois do deploy**: `npm run test:e2e:prod-url -- <url>` e o roteiro manual (cadastro com o
   seu e-mail, login, recuperação, lançamentos, limites, histórico, no celular e no computador).

Segurança que já vem do código: CSP sem origens externas, HSTS, COOP, cookies `httpOnly` e
`Secure`, limite de tentativas no login/cadastro/recuperação, RLS em todas as tabelas, `noindex`.
