-- =====================================================================================
-- Fundação do banco do MeuFinanceiro (etapa 5)
--
-- 1. Privilégios padrão do esquema public: nada criado daqui em diante fica acessível à API
--    (anon/authenticated) por omissão. Cada tabela concede explicitamente o que precisa.
-- 2. Esquema `private`: funções internas (triggers). Não é exposto pela API do Supabase e os
--    papéis da API não têm USAGE nele, então nada aqui pode ser chamado via RPC.
-- 3. private.guard_row_metadata(): created_at/updated_at controlados pelo banco; id e user_id
--    imutáveis.
-- 4. public.audit_log + private.audit_row_change(): histórico de alterações (old/new em jsonb).
--
-- Compatibilidade: só recursos do PostgreSQL 15+ (o Supabase do projeto usa 17; os testes locais
-- usam PGlite/PostgreSQL 19 — ver tests/db/README.md). Nada aqui exige superusuário.
--
-- PADRÃO PARA TODA TABELA NOVA COM DADOS DO USUÁRIO (etapas seguintes):
--   id uuid primary key default gen_random_uuid(),
--   user_id uuid not null references auth.users (id) on delete cascade,
--   ...,
--   created_at timestamptz not null default now(),
--   updated_at timestamptz not null default now(),
--   + unique (id, user_id[, kind])          -- alvo das FKs compostas entre tabelas do usuário
--   + FKs compostas (x_id, user_id[, kind]) references x (id, user_id[, kind])
--   + index começando por user_id
--   Exclusão é definitiva (DELETE); o registro anterior fica no audit_log pelo trigger abaixo.
--   + alter table ... enable row level security
--   + revoke all ... from anon, authenticated; grant <só o necessário> ... to authenticated
--   + políticas por operação, `to authenticated`, com ((select auth.uid()) = user_id)
--   + trigger before insert or update: private.guard_row_metadata()
--   + trigger after insert or update or delete: private.audit_row_change()
-- O teste tests/db/security-invariants.test.ts falha se uma tabela de public ficar sem RLS.
-- =====================================================================================

-- 1. Privilégios padrão --------------------------------------------------------------

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
-- Atenção: o EXECUTE para PUBLIC em funções novas é um padrão GLOBAL do PostgreSQL, que um REVOKE
-- por esquema não remove. Não o revogamos globalmente de propósito: isso afetaria também funções
-- de extensões criadas por `postgres` no Supabase. Em vez disso, toda função criada nas migrações
-- faz `revoke all on function ... from public` e recebe GRANT explícito se for chamada pela API;
-- o teste tests/db/security-invariants.test.ts falha se alguma função de public ou private ficar
-- executável por anon.

-- 2. Esquema privado -----------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
comment on schema private is
  'Funções internas do MeuFinanceiro (triggers). Não exposto pela API; sem USAGE para anon/authenticated.';

-- 3. Metadados da linha --------------------------------------------------------------

-- Insert: created_at e updated_at = agora (ignora valores enviados pelo cliente).
-- Update: id e user_id imutáveis (erro); created_at preservado; updated_at = agora.
-- Usa to_jsonb para servir a qualquer tabela, tenha ela user_id ou não.
create function private.guard_row_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  old_row := to_jsonb(old);
  new_row := to_jsonb(new);

  if new_row -> 'id' is distinct from old_row -> 'id' then
    raise exception 'A coluna id de %.% não pode ser alterada', tg_table_schema, tg_table_name
      using errcode = '42501';
  end if;
  if new_row -> 'user_id' is distinct from old_row -> 'user_id' then
    raise exception 'A coluna user_id de %.% não pode ser alterada', tg_table_schema, tg_table_name
      using errcode = '42501';
  end if;

  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.guard_row_metadata() from public;
comment on function private.guard_row_metadata() is
  'Trigger BEFORE INSERT OR UPDATE: datas controladas pelo banco; id e user_id imutáveis.';

-- 4. Auditoria -----------------------------------------------------------------------

-- Somente leitura para o dono; escrita exclusiva do trigger. Append-only: por isso tem
-- created_at, mas não updated_at (exceção documentada à regra geral).
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  record_id uuid not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  changed_by uuid,
  created_at timestamptz not null default now(),
  constraint audit_log_action_check check (action in ('INSERT', 'UPDATE', 'DELETE')),
  constraint audit_log_data_matches_action check (
    (action = 'INSERT' and old_data is null and new_data is not null)
    or (action = 'UPDATE' and old_data is not null and new_data is not null)
    or (action = 'DELETE' and old_data is not null and new_data is null)
  )
);

comment on table public.audit_log is
  'Histórico de alterações dos registros do usuário. Escrito só por private.audit_row_change().';
comment on column public.audit_log.changed_by is
  'auth.uid() de quem fez a alteração; nulo quando foi o próprio sistema (ex.: cadastro).';

create index audit_log_user_id_created_at_idx on public.audit_log (user_id, created_at desc);
create index audit_log_table_name_record_id_idx on public.audit_log (table_name, record_id);

alter table public.audit_log enable row level security;

revoke all on table public.audit_log from anon, authenticated;
revoke all on sequence public.audit_log_id_seq from anon, authenticated;
grant select on table public.audit_log to authenticated;
-- Append-only também para o backend: a service_role (que ignora a RLS) só lê. A exclusão em
-- cascata pela FK continua funcionando (as ações de FK rodam com o dono da tabela).
revoke insert, update, delete, truncate on table public.audit_log from service_role;

create policy "audit_log_select_own"
  on public.audit_log
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Trigger AFTER INSERT OR UPDATE OR DELETE ... FOR EACH ROW.
-- Argumento opcional: nome da coluna que identifica o dono (padrão 'user_id'; em profiles, 'id').
-- SECURITY DEFINER porque o usuário não tem privilégio de escrita em audit_log.
-- Não registra: updates sem mudança real (só updated_at) e linhas cujo dono não existe mais
-- (exclusão em cascata da conta: o histórico é apagado junto, por LGPD).
create function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_column text := coalesce(tg_argv[0], 'user_id');
  old_row jsonb;
  new_row jsonb;
  current_row jsonb;
  owner_id uuid;
begin
  if tg_op <> 'INSERT' then
    old_row := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    new_row := to_jsonb(new);
  end if;
  current_row := coalesce(new_row, old_row);

  if not (current_row ? owner_column) or not (current_row ? 'id') then
    raise exception 'audit_row_change: %.% precisa das colunas id e %',
      tg_table_schema, tg_table_name, owner_column;
  end if;

  if tg_op = 'UPDATE' and (old_row - 'updated_at') = (new_row - 'updated_at') then
    return null;
  end if;

  owner_id := (current_row ->> owner_column)::uuid;
  if owner_id is null or not exists (select 1 from auth.users as u where u.id = owner_id) then
    return null;
  end if;

  insert into public.audit_log (user_id, table_name, record_id, action, old_data, new_data, changed_by)
  values (
    owner_id,
    tg_table_name,
    (current_row ->> 'id')::uuid,
    tg_op,
    old_row,
    new_row,
    auth.uid()
  );

  return null;
end;
$$;

revoke all on function private.audit_row_change() from public;
comment on function private.audit_row_change() is
  'Trigger AFTER INSERT OR UPDATE OR DELETE: grava old/new em public.audit_log.';
