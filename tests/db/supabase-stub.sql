-- Réplica MÍNIMA do ambiente de um projeto Supabase, só para os testes locais com PGlite.
-- NÃO é uma migração e nunca é aplicada no Supabase real (lá, tudo isto já existe).
--
-- O que é reproduzido, por ser o que as migrações e as políticas RLS usam:
--   - papéis anon, authenticated e service_role (este com BYPASSRLS, como no Supabase);
--   - esquema auth com auth.users (só as colunas usadas pelas migrações) e as funções
--     auth.uid(), auth.role() e auth.jwt(), com a mesma definição do Supabase (leem as claims do
--     JWT da configuração `request.jwt.claims`, que o PostgREST define a cada requisição);
--   - os privilégios PADRÃO do Supabase no esquema public: toda tabela, sequência ou função nova
--     fica com ALL para anon, authenticated e service_role. É o cenário mais permissivo; as
--     migrações precisam retirar esses privilégios explicitamente, e os testes provam que retiram.
--
-- Diferenças conhecidas em relação ao Supabase real estão em tests/db/README.md.

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function auth.uid() returns uuid
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

create function auth.role() returns text
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;

create function auth.jwt() returns jsonb
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')
  )::jsonb
$$;

grant execute on function auth.uid(), auth.role(), auth.jwt() to anon, authenticated, service_role;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;
