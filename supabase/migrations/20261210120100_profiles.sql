-- =====================================================================================
-- Perfis de usuário (etapa 5)
--
-- Uma linha por usuário de auth.users, criada automaticamente no cadastro. A chave primária é o
-- próprio id do usuário (por isso não há coluna user_id: o dono é `id`).
--
-- Acesso pela API:
--   SELECT  — só o próprio perfil.
--   UPDATE  — só o próprio perfil e só as colunas display_name e default_currency (GRANT por
--             coluna; id, created_at e updated_at não são graváveis pelo cliente).
--   INSERT  — nenhum: o perfil nasce pelo trigger de cadastro.
--   DELETE  — nenhum: o perfil some junto com a conta (on delete cascade em auth.users).
-- =====================================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  default_currency text not null default 'BRL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_check check (
    display_name is null
    or (
      display_name = btrim(display_name)
      and char_length(display_name) between 1 and 80
      and display_name !~ '[[:cntrl:]]'
    )
  ),
  constraint profiles_default_currency_check check (default_currency ~ '^[A-Z]{3}$')
);

comment on table public.profiles is 'Perfil do usuário (1:1 com auth.users), criado no cadastro.';
comment on column public.profiles.default_currency is 'Código ISO 4217 da moeda padrão (BRL).';

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, default_currency) on table public.profiles to authenticated;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger guard_row_metadata
  before insert or update on public.profiles
  for each row execute function private.guard_row_metadata();

create trigger audit_row_change
  after insert or update or delete on public.profiles
  for each row execute function private.audit_row_change('id');

-- Cadastro: cria o perfil. SECURITY DEFINER porque quem insere em auth.users é o serviço de
-- autenticação, sem privilégio em public.profiles. O nome vem de raw_user_meta_data, que o
-- próprio usuário controla: é normalizado (controles e espaços repetidos viram um espaço, pontas
-- aparadas, no máximo 80 caracteres) para nunca violar o CHECK — um CHECK violado aqui faria o
-- cadastro inteiro falhar.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_name text;
begin
  normalized_name := btrim(
    regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'display_name', ''),
      '[[:space:][:cntrl:]]+', ' ', 'g'
    )
  );
  normalized_name := nullif(btrim(left(normalized_name, 80)), '');

  insert into public.profiles (id, display_name) values (new.id, normalized_name);
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;
comment on function private.handle_new_user() is
  'Trigger AFTER INSERT em auth.users: cria public.profiles para o novo usuário.';

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
