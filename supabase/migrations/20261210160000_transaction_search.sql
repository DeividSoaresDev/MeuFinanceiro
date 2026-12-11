-- =====================================================================================
-- Busca e filtros de movimentações (Etapa 2)
--
-- public.filtered_transactions(): ÚNICA definição dos filtros da lista (período, tipo,
-- categoria e texto na descrição ou no nome da categoria). A lista (com ordenação e paginação
-- pelo PostgREST) e os totais usam a mesma função, então nunca divergem.
-- public.transaction_totals(): receitas e despesas do conjunto filtrado, somadas no banco
-- (o PostgREST limita o número de linhas por resposta; somar no app daria total errado).
--
-- Ambas são SECURITY INVOKER: rodam com o papel de quem chama, e a RLS de transactions e
-- categories vale normalmente; o filtro por auth.uid() é redundante de propósito.
-- Só `authenticated` executa (anon não). Na busca, %, _ e \ digitados são literais.
-- =====================================================================================

create function public.filtered_transactions(
  p_from date,
  p_to date,
  p_kind text default null,
  p_category_id uuid default null,
  p_search text default null
)
returns setof public.transactions
language sql
stable
security invoker
set search_path = ''
as $$
  with search as (
    select case
      when nullif(btrim(p_search), '') is null then null
      else '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    end as pattern
  )
  select t.*
  from public.transactions t, search s
  where t.user_id = (select auth.uid())
    and t.occurred_on between p_from and p_to
    and (p_kind is null or t.kind = p_kind)
    and (p_category_id is null or t.category_id = p_category_id)
    and (
      s.pattern is null
      or t.description ilike s.pattern escape '\'
      or exists (
        select 1 from public.categories c
        where c.id = t.category_id and c.name ilike s.pattern escape '\'
      )
    );
$$;

create function public.transaction_totals(
  p_from date,
  p_to date,
  p_kind text default null,
  p_category_id uuid default null,
  p_search text default null
)
returns table (kind text, total bigint, transaction_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.kind, sum(f.amount)::bigint, count(*)::integer
  from public.filtered_transactions(p_from, p_to, p_kind, p_category_id, p_search) f
  group by f.kind;
$$;

comment on function public.filtered_transactions(date, date, text, uuid, text) is
  'Movimentações do usuário no período, com filtros opcionais de tipo, categoria e texto.';
comment on function public.transaction_totals(date, date, text, uuid, text) is
  'Receitas e despesas (soma e quantidade) do mesmo conjunto de filtered_transactions.';

revoke all on function public.filtered_transactions(date, date, text, uuid, text) from public;
revoke all on function public.transaction_totals(date, date, text, uuid, text) from public;
grant execute on function public.filtered_transactions(date, date, text, uuid, text)
  to authenticated;
grant execute on function public.transaction_totals(date, date, text, uuid, text)
  to authenticated;
