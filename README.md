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
npm run test:e2e       # E2E sem banco (desktop e celular); sobe o next dev sozinho
npm run test:e2e:real  # E2E contra o Supabase de desenvolvimento (ver tests/e2e/real/README.md)
npm run build          # build de produção
```

Os testes de banco rodam as migrações num PostgreSQL em WASM (PGlite), um arquivo por vez para
caber em 8 GB de RAM. Limitações em [`tests/db/README.md`](./tests/db/README.md): passar aqui não
substitui os testes contra o Supabase real.

## Banco de dados

- Migrações em `supabase/migrations/`, aplicadas com o Supabase CLI (`npx supabase db push
--remote`) num projeto vinculado (`npx supabase link --project-ref <ref>`). Nunca editar uma
  migração já aplicada: crie outra (`npx supabase migration new <nome>`).
- RLS em todas as tabelas; o app só usa a chave publicável e a sessão do usuário.
- Modelos de e-mail do Auth em `supabase/templates/` (assuntos em `supabase/config.jsonc`). Num
  projeto hospedado eles precisam ser colados no painel (Authentication → Emails).

## Publicação (Vercel)

Checklist para quando a publicação for autorizada (Etapa 5):

1. **Supabase de produção** (projeto separado do de desenvolvimento): aplicar as migrações;
   em Authentication → URL Configuration, _Site URL_ = domínio de produção (https) e _Redirect
   URL_ = `https://<domínio>/auth/confirmar`; senha mínima 10; confirmação de e-mail ligada;
   "Secure password change" ligado e "Require current password" desligado; colar os modelos de
   e-mail e assuntos; configurar SMTP próprio (o envio padrão do Supabase tem limite baixo).
2. **Vercel**: importar o repositório (framework Next.js, comandos padrão). Variáveis de ambiente
   de produção: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `APP_URL`
   (https, obrigatória em produção). **Nunca** a secret/service_role key.
3. **Depois do primeiro deploy**: cadastro com confirmação de e-mail, login, recuperação de senha,
   lançar/editar/excluir, limites e histórico, no celular e no computador; conferir cabeçalhos de
   segurança e o `robots.txt`.
4. Pontos em aberto (ver `CLAUDE.md`): limite de tentativas de login por IP (o Auth vê o IP do
   servidor) e CSP completa com nonce.
