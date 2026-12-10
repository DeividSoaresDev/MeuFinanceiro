-- =====================================================================================
-- Categorias de receitas e despesas (Etapa 1 do novo escopo)
--
-- - Cada categoria é de um tipo (income/expense) e pertence a um usuário.
-- - unique (id, user_id, kind): alvo da FK composta de transactions, que garante no banco que a
--   movimentação usa uma categoria do MESMO usuário e do MESMO tipo.
-- - O tipo não muda depois de criado (sem GRANT de UPDATE em kind): trocar o tipo de uma
--   categoria com movimentações quebraria o significado delas.
-- - Nome único por usuário e tipo entre as categorias ATIVAS (sem diferenciar maiúsculas).
-- - Categoria em uso não é apagada (FK restrict em transactions/budgets): é arquivada
--   (archived_at). Categoria nunca usada pode ser apagada.
-- - As categorias iniciais são criadas no cadastro (trigger em profiles). A lista é a mesma de
--   src/modules/categories/domain/default-categories.ts (comparadas em teste).
-- =====================================================================================

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  name text not null,
  icon text not null default 'other',
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_kind_check check (kind in ('income', 'expense')),
  constraint categories_name_check check (
    name = btrim(name) and char_length(name) between 1 and 40 and name !~ '[[:cntrl:]]'
  ),
  constraint categories_icon_check check (icon ~ '^[a-z][a-z-]{0,31}$'),
  constraint categories_sort_order_check check (sort_order between 0 and 10000),
  constraint categories_id_user_id_kind_key unique (id, user_id, kind)
);

comment on table public.categories is 'Categorias de receitas e despesas do usuário.';
comment on column public.categories.archived_at is
  'Arquivada: some das opções de lançamento, mas continua nas movimentações e no histórico.';

create index categories_user_id_kind_sort_order_idx
  on public.categories (user_id, kind, sort_order);
create unique index categories_active_name_key
  on public.categories (user_id, kind, lower(name))
  where archived_at is null;

alter table public.categories enable row level security;

revoke all on table public.categories from anon, authenticated;
grant select, insert, delete on table public.categories to authenticated;
grant update (name, icon, sort_order, archived_at) on table public.categories to authenticated;

create policy "categories_select_own"
  on public.categories for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "categories_insert_own"
  on public.categories for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "categories_update_own"
  on public.categories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "categories_delete_own"
  on public.categories for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger guard_row_metadata
  before insert or update on public.categories
  for each row execute function private.guard_row_metadata();

create trigger audit_row_change
  after insert or update or delete on public.categories
  for each row execute function private.audit_row_change();

-- Categorias iniciais, criadas junto com o perfil no cadastro. SECURITY DEFINER porque roda no
-- contexto do serviço de autenticação, sem privilégio em public.categories.
create function private.create_default_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, kind, name, icon, sort_order)
  values
    (new.id, 'expense', 'Alimentação', 'food', 0),
    (new.id, 'expense', 'Transporte', 'transport', 1),
    (new.id, 'expense', 'Moradia', 'housing', 2),
    (new.id, 'expense', 'Saúde', 'health', 3),
    (new.id, 'expense', 'Lazer', 'leisure', 4),
    (new.id, 'expense', 'Compras', 'shopping', 5),
    (new.id, 'expense', 'Assinaturas', 'subscriptions', 6),
    (new.id, 'expense', 'Educação', 'education', 7),
    (new.id, 'expense', 'Outros', 'other', 8),
    (new.id, 'income', 'Salário', 'salary', 0),
    (new.id, 'income', 'Renda extra', 'extra-income', 1),
    (new.id, 'income', 'Serviços', 'services', 2),
    (new.id, 'income', 'Outros', 'other', 3);
  return new;
end;
$$;

revoke all on function private.create_default_categories() from public;
comment on function private.create_default_categories() is
  'Trigger AFTER INSERT em public.profiles: cria as categorias iniciais do usuário.';

create trigger create_default_categories
  after insert on public.profiles
  for each row execute function private.create_default_categories();
