# Testes E2E reais (Supabase de desenvolvimento)

`npm run test:e2e:real` roda o app local (`next dev`) contra o projeto Supabase de
**desenvolvimento**, com dois usuários de teste fictícios (A e B). Nunca aponte para produção.

## O que cobrem

- `isolation.spec.ts` (só API, uma vez): A não lê, altera, apaga nem grava em nome de B, nem usa a
  categoria de B, em todas as tabelas, na view e nas funções de busca/totais; visitante (chave
  publicável sem sessão) não lê nada; o schema `private` não é exposto.
- `transactions.spec.ts` (desktop e celular): lançar, buscar, editar e excluir; criar e arquivar
  categoria; sincronização entre dois navegadores; B não vê nem abre a movimentação de A (recebe a
  tela "Página não encontrada", sem formulário nem dados de A; o status HTTP já saiu 200 porque a
  página é transmitida em partes).
- `layout.spec.ts` (desktop e celular): todas as telas logadas abrem pelo menu e cabem na largura
  (a do projeto e 360 px), sem rolagem horizontal, com uma categoria de nome no tamanho máximo e
  os filtros abertos. No celular, rolagem horizontal desloca a área visível e faz toques caírem
  no elemento errado.
- `dashboard-planning.spec.ts` (desktop e celular): painel e histórico de um mês passado com
  lançamentos fictícios (resultado = receitas − despesas, gastos por categoria, mês a mês,
  comparação); limite de categoria (definir, aviso de 80%, ultrapassado, histórico do limite,
  remover); o banco recusa limite em mês anterior. Cada projeto usa meses próprios e apaga o que
  criou.

Última execução completa: **2026-12-14, 23 de 23 passando** (setup, 12 testes no desktop, 3 deles
de isolamento por API, 9 no celular e teardown; cerca de 1,5 min). Um worker só: os dois usuários são
compartilhados e o plano gratuito tem limites de taxa.

## Configuração (uma vez, só na sua máquina)

1. `.env.local`: `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` do projeto
   de desenvolvimento (ver `.env.example`).
2. `.env.e2e.local` (não versionado, coberto por `.env*` no `.gitignore`):

   ```
   # Chave administrativa (secret key) do projeto de DESENVOLVIMENTO. Só para criar/apagar os
   # usuários de teste. Nunca em .env.local, nunca em NEXT_PUBLIC_*, nunca em commits.
   SUPABASE_SECRET_KEY=
   # Ref do projeto de desenvolvimento (o subdomínio de NEXT_PUBLIC_SUPABASE_URL). Trava contra
   # rodar no projeto errado.
   E2E_SUPABASE_PROJECT_REF=
   ```

## Como funciona e por que é seguro

- **Usuários pela API oficial:** o setup apaga e recria `e2e-usuario-a@meufinanceiro.test` e
  `e2e-usuario-b@meufinanceiro.test` com `auth.admin.createUser` (e-mail já confirmado, sem
  enviar e-mail) e o teardown os apaga com `auth.admin.deleteUser`. Nenhum SQL em `auth.*`. Os
  dados deles saem em cascata. `.test` é um domínio reservado: nenhum e-mail real é usado.
- **Senha aleatória por execução**, guardada só em `tests/e2e/.auth/` (ignorado pelo git e
  apagado no teardown), junto com as sessões salvas.
- **A chave administrativa** é lida só por `adminClient()` em `support.ts`, nos processos de
  setup/teardown do Playwright. O servidor do app não a recebe (o Next lê só `.env.local`/`.env`),
  e o navegador nunca. `src/secrets-boundary.test.ts` falha se `src/` ler qualquer variável fora
  da lista permitida ou se houver chave em arquivo do repositório.
- **Trava de projeto:** se a URL de `.env.local` não for de `E2E_SUPABASE_PROJECT_REF`, nada roda.
  Só contas `@meufinanceiro.test` são apagadas.
- Login dos testes pela tela real do app (cookies httpOnly), como um usuário faria.
