-- =====================================================================================
-- Limites mensais por categoria de despesa + totais mensais (Etapa 1 do novo escopo)
--
-- Limites RECORRENTES ATÉ SEREM ALTERADOS (decisão de 2026-12-10):
-- - Cada linha diz "a partir do mês starts_month, o limite desta categoria é amount".
--   amount nulo = "sem limite a partir deste mês".
-- - O limite de um mês M é a linha com o maior starts_month <= M (resolvido em
--   src/modules/budgets/domain).
-- - Meses passados nunca mudam: o trigger private.guard_budget_history() recusa inserir,
--   alterar ou apagar linhas com starts_month anterior ao mês atual (America/Sao_Paulo). Mudar
--   um limite = criar/ajustar a linha do mês atual (ou de um mês futuro); as linhas antigas
--   continuam valendo para os meses delas. Única exceção: a exclusão da conta (cascata).
-- - Só categorias de despesa: category_kind é fixo em 'expense' e entra na FK composta.
--
-- Totais: a view monthly_category_totals soma as movimentações por usuário, mês, tipo e
-- categoria (security_invoker: respeita a RLS de quem consulta). Resultado do mês =
-- receitas do mês − despesas do mês, calculado a partir dela; nada é guardado.
-- =====================================================================================

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null,
  category_kind text not null default 'expense',
  amount bigint,
  starts_month text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_category_kind_check check (category_kind = 'expense'),
  constraint budgets_amount_check check (amount is null or (amount > 0 and amount <= 100000000000)),
  constraint budgets_starts_month_check check (starts_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  constraint budgets_user_id_category_id_starts_month_key unique (user_id, category_id, starts_month),
  constraint budgets_category_fkey foreign key (category_id, user_id, category_kind)
    references public.categories (id, user_id, kind)
);

comment on table public.budgets is
  'Limite mensal de uma categoria de despesa a partir de um mês; vale até a próxima linha.';
comment on column public.budgets.amount is
  'Limite em centavos; nulo = sem limite a partir de starts_month.';
comment on column public.budgets.starts_month is 'Primeiro mês (YYYY-MM) em que o limite vale.';

-- Cobre a FK composta budgets_category_fkey (verificada ao apagar ou alterar uma categoria).
create index budgets_category_id_user_id_category_kind_idx
  on public.budgets (category_id, user_id, category_kind);

alter table public.budgets enable row level security;

revoke all on table public.budgets from anon, authenticated;
grant select, insert, delete on table public.budgets to authenticated;
grant update (amount) on table public.budgets to authenticated;

create policy "budgets_select_own"
  on public.budgets for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "budgets_insert_own"
  on public.budgets for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "budgets_update_own"
  on public.budgets for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "budgets_delete_own"
  on public.budgets for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger guard_row_metadata
  before insert or update on public.budgets
  for each row execute function private.guard_row_metadata();

create trigger audit_row_change
  after insert or update or delete on public.budgets
  for each row execute function private.audit_row_change();

-- Mês atual no fuso do app, no mesmo formato de starts_month.
create function private.current_app_month()
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM');
$$;

revoke all on function private.current_app_month() from public;

-- Impede reescrever a história dos limites. SECURITY DEFINER só para consultar auth.users na
-- exclusão da conta (cascata), quando as linhas antigas precisam sair junto.
create function private.guard_budget_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_month text := private.current_app_month();
begin
  if tg_op = 'DELETE' then
    if old.starts_month < current_month
       and exists (select 1 from auth.users u where u.id = old.user_id) then
      raise exception 'Limites de meses anteriores não podem ser apagados.'
        using errcode = 'check_violation', constraint = 'budgets_history_check';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.starts_month < current_month then
    raise exception 'Limites de meses anteriores não podem ser alterados.'
      using errcode = 'check_violation', constraint = 'budgets_history_check';
  end if;

  if new.starts_month < current_month then
    raise exception 'Limites só podem começar no mês atual ou em um mês futuro.'
      using errcode = 'check_violation', constraint = 'budgets_history_check';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_budget_history() from public;
comment on function private.guard_budget_history() is
  'Recusa inserir, alterar ou apagar limites de meses anteriores ao atual (São Paulo).';

create trigger guard_budget_history
  before insert or update or delete on public.budgets
  for each row execute function private.guard_budget_history();

-- Totais mensais ----------------------------------------------------------------------

create view public.monthly_category_totals
with (security_invoker = true)
as
select
  t.user_id,
  to_char(t.occurred_on, 'YYYY-MM') as month,
  t.kind,
  t.category_id,
  sum(t.amount)::bigint as total,
  count(*)::integer as transaction_count
from public.transactions t
group by t.user_id, to_char(t.occurred_on, 'YYYY-MM'), t.kind, t.category_id;

comment on view public.monthly_category_totals is
  'Soma das movimentações por usuário, mês (YYYY-MM), tipo e categoria. Respeita a RLS.';

revoke all on public.monthly_category_totals from anon, authenticated;
grant select on public.monthly_category_totals to authenticated;
