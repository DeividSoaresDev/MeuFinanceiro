# Testes de banco (PGlite)

`tests/db/*.test.ts` aplica todas as migrações de `supabase/migrations/` num PostgreSQL compilado
para WASM ([PGlite](https://pglite.dev)) e testa restrições, triggers e políticas RLS. Rodam no
`npm test`, sem Docker, sem rede e sem o projeto Supabase remoto.

- `supabase-stub.sql`: réplica mínima do ambiente Supabase (papéis `anon`, `authenticated`,
  `service_role`; `auth.users`; `auth.uid()`, `auth.role()`, `auth.jwt()`; privilégios padrão
  do esquema `public`).
- `harness.ts`: cria o banco (`createTestDatabase`), cria usuários (`createAuthUser`) e executa
  consultas como um usuário ou como anônimo (`asUser`, `queryAs`), do mesmo jeito que o PostgREST
  faz: `SET LOCAL ROLE` + claims do JWT em `request.jwt.claims`.

## O que estes testes NÃO provam (limitações conhecidas)

Um teste verde aqui não substitui os testes contra o Supabase real (`tests/e2e/rls`, que exigem
o projeto remoto e só rodam com aprovação). Diferenças conhecidas:

1. **Versão do PostgreSQL.** O PGlite 0.6 é PostgreSQL **19**; o Supabase do projeto usa **17**
   (`supabase/config.jsonc`, `major_version`). Uma sintaxe nova do 18/19 passaria aqui e falharia
   lá. Mitigação: as migrações usam apenas recursos disponíveis desde o PostgreSQL 15.
2. **Superusuário.** Aqui as migrações rodam como `postgres` **superusuário**. No Supabase
   hospedado, `postgres` não é superusuário (tem `BYPASSRLS` e é dono dos objetos que cria). Uma
   operação que exija superusuário passaria aqui e falharia no `db push`. As migrações evitam
   esse tipo de operação (nada de `create extension` restrita, `alter system`, objetos de outros
   donos, exceto o trigger em `auth.users`, padrão documentado pelo Supabase).
3. **`auth.users` simplificada.** Só as colunas usadas pelas migrações (`id`, `email`,
   `raw_user_meta_data`, datas). Os testes não exercitam o serviço de autenticação real
   (cadastro, confirmação, sessão, JWT assinado): isso é coberto pelos E2E com o projeto remoto.
4. **Sem PostgREST.** As consultas vão direto ao Postgres com o papel e as claims da requisição.
   O que o PostgREST acrescenta (esquemas expostos, limites, cabeçalhos) não é testado.
5. **Privilégios padrão.** O stub concede ALL para `anon`/`authenticated`/`service_role` em todo
   objeto novo de `public` (comportamento clássico do Supabase). Projetos novos podem vir mais
   restritivos; as migrações revogam e concedem explicitamente, então funcionam nos dois casos.
6. **Papéis internos do Supabase** (`supabase_admin`, `supabase_auth_admin`, `authenticator`)
   não existem aqui. O trigger de cadastro é testado inserindo em `auth.users` como `postgres`.
7. **Mês atual real.** A proteção dos limites de meses anteriores (`private.guard_budget_history`)
   usa o relógio do banco. Para simular linhas criadas em meses passados, `budgets.test.ts` grava
   como superusuário com `session_replication_role = replica` (triggers desligados), algo que a
   aplicação não pode fazer. A virada de mês em si não é testada.
