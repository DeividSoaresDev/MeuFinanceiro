-- =====================================================================================
-- Movimentações: receitas e despesas registradas pelo usuário (Etapa 1 do novo escopo)
--
-- - Só existem receitas (income) e despesas (expense). Não há contas, saldos, cartões,
--   faturas, parcelas nem transferências: o resultado do mês é receitas − despesas do mês.
-- - amount: centavos, inteiro positivo (o tipo define o sinal). Teto de R$ 1 bilhão por
--   lançamento, para barrar erro de digitação e manter as somas longe do limite de bigint.
-- - FK composta (category_id, user_id, kind) → categories (id, user_id, kind): a categoria é do
--   MESMO usuário e do MESMO tipo, garantido pelo banco. NO ACTION (e não RESTRICT) para que a
--   exclusão da conta, que apaga categorias e movimentações na mesma instrução, funcione; uma
--   categoria em uso continua sem poder ser apagada (o app a arquiva).
-- - Descrição opcional (decisão de 2026-12-10): nula quando não informada; quando informada,
--   de 1 a 120 caracteres, sem espaços nas pontas nem caracteres de controle.
-- - Exclusão definitiva (DELETE), com o registro anterior guardado no audit_log pelo trigger.
-- =====================================================================================

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  amount bigint not null,
  currency text not null default 'BRL',
  description text,
  category_id uuid not null,
  occurred_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_kind_check check (kind in ('income', 'expense')),
  constraint transactions_amount_check check (amount > 0 and amount <= 100000000000),
  constraint transactions_currency_check check (currency ~ '^[A-Z]{3}$'),
  constraint transactions_description_check check (
    description is null
    or description = btrim(description)
    and char_length(description) between 1 and 120
    and description !~ '[[:cntrl:]]'
  ),
  constraint transactions_occurred_on_check check (
    occurred_on between date '2000-01-01' and date '2099-12-31'
  ),
  constraint transactions_category_fkey foreign key (category_id, user_id, kind)
    references public.categories (id, user_id, kind)
);

comment on table public.transactions is
  'Receitas e despesas registradas pelo usuário. Exclusão definitiva, auditada.';
comment on column public.transactions.amount is 'Valor em centavos, sempre positivo.';
comment on column public.transactions.occurred_on is 'Data da movimentação (calendário de São Paulo).';

create index transactions_user_id_occurred_on_idx
  on public.transactions (user_id, occurred_on desc, created_at desc);
-- Cobre a FK composta transactions_category_fkey (verificada ao apagar ou alterar uma categoria)
-- e, pelo prefixo category_id, o filtro por categoria da lista.
create index transactions_category_id_user_id_kind_idx
  on public.transactions (category_id, user_id, kind);

alter table public.transactions enable row level security;

revoke all on table public.transactions from anon, authenticated;
grant select, insert, delete on table public.transactions to authenticated;
grant update (kind, amount, description, category_id, occurred_on)
  on table public.transactions to authenticated;

create policy "transactions_select_own"
  on public.transactions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "transactions_insert_own"
  on public.transactions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "transactions_update_own"
  on public.transactions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "transactions_delete_own"
  on public.transactions for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger guard_row_metadata
  before insert or update on public.transactions
  for each row execute function private.guard_row_metadata();

create trigger audit_row_change
  after insert or update or delete on public.transactions
  for each row execute function private.audit_row_change();
