// Invariantes de segurança verificados no CATÁLOGO do banco, depois de todas as migrações.
// Valem automaticamente para as tabelas das próximas etapas: uma tabela nova que esqueça RLS,
// política, privilégio, trigger ou índice faz este teste falhar. Padrão em
// supabase/migrations/20261210120000_foundation.sql.
//
// Cada verificação é uma consulta que lista VIOLAÇÕES. Ela roda duas vezes:
//   1. no banco real das migrações, onde precisa voltar vazia;
//   2. num banco com objetos propositalmente errados (controle negativo), onde precisa encontrar
//      exatamente as violações plantadas — prova de que a consulta não passa "no vazio".
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DB_SETUP_TIMEOUT_MS, createTestDatabase, type Db } from "./harness";

/** Tabelas append-only, sem updated_at nem trigger de auditoria (exceções documentadas). */
const APPEND_ONLY_TABLES = ["audit_log"];
const appendOnlyList = APPEND_ONLY_TABLES.map((t) => `'${t}'`).join(", ");

const PUBLIC_TABLES = `
  select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
`;

/** Tabelas e views (as views também são expostas pela API). */
const PUBLIC_RELATIONS = `
  select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
`;

const PUBLIC_VIEWS = `
  select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('v', 'm')
`;

type Check = { title: string; sql: string; planted: string[] };

const CHECKS: Check[] = [
  {
    title: "toda tabela tem RLS habilitada",
    sql: `select t.relname as v from (${PUBLIC_TABLES}) t
          join pg_class c on c.oid = t.oid where not c.relrowsecurity`,
    planted: ["bad_table"],
  },
  {
    title: "toda tabela tem ao menos uma política",
    sql: `select t.relname as v from (${PUBLIC_TABLES}) t
          where not exists (select 1 from pg_policy p where p.polrelid = t.oid)`,
    planted: ["bad_table"],
  },
  {
    title: "toda política vale só para authenticated e depende de auth.uid()",
    sql: `select tablename || '.' || policyname as v from pg_policies
          where schemaname = 'public'
            and (roles <> array['authenticated']::name[]
                 or (qual is not null and qual not like '%auth.uid()%')
                 or (with_check is not null and with_check not like '%auth.uid()%'))`,
    planted: ["bad_policy.bad_open"],
  },
  {
    title: "nenhuma política é incondicional (using/with check true)",
    sql: `select tablename || '.' || policyname as v from pg_policies
          where schemaname = 'public' and (qual = 'true' or with_check = 'true')`,
    planted: ["bad_policy.bad_open"],
  },
  {
    title: "anon não tem privilégio em nenhuma tabela ou view de public",
    sql: `select t.relname || ':' || p as v from (${PUBLIC_RELATIONS}) t
          cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) as p
          where has_table_privilege('anon', t.oid, p)`,
    planted: ["bad_table:SELECT", "bad_view:SELECT"],
  },
  {
    title: "anon não tem privilégio em nenhuma coluna de public",
    sql: `select t.relname as v from (${PUBLIC_RELATIONS}) t
          where has_any_column_privilege('anon', t.oid, 'SELECT, INSERT, UPDATE, REFERENCES')`,
    planted: ["bad_table", "bad_view"],
  },
  {
    title: "authenticated nunca recebe TRUNCATE, REFERENCES ou TRIGGER",
    sql: `select t.relname || ':' || p as v from (${PUBLIC_RELATIONS}) t
          cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER']) as p
          where has_table_privilege('authenticated', t.oid, p)`,
    planted: ["bad_table:TRUNCATE"],
  },
  {
    title: "views de public são somente leitura para authenticated",
    sql: `select t.relname || ':' || p as v from (${PUBLIC_VIEWS}) t
          cross join unnest(array['INSERT','UPDATE','DELETE']) as p
          where has_table_privilege('authenticated', t.oid, p)`,
    planted: ["bad_view:INSERT"],
  },
  {
    title: "toda coluna user_id referencia auth.users (on delete cascade) e lidera um índice",
    sql: `select t.relname as v from (${PUBLIC_TABLES}) t
          join pg_attribute a on a.attrelid = t.oid and a.attname = 'user_id' and not a.attisdropped
          where not exists (
                  select 1 from pg_constraint k
                  where k.conrelid = t.oid and k.contype = 'f' and a.attnum = any (k.conkey)
                    and k.confrelid = 'auth.users'::regclass and k.confdeltype = 'c')
             or not exists (
                  select 1 from pg_index i where i.indrelid = t.oid and i.indkey[0] = a.attnum)`,
    planted: ["bad_table"],
  },
  {
    title: "toda tabela com updated_at usa o trigger guard_row_metadata",
    sql: `select t.relname as v from (${PUBLIC_TABLES}) t
          join pg_attribute a on a.attrelid = t.oid and a.attname = 'updated_at' and not a.attisdropped
          where not exists (
            select 1 from pg_trigger tg join pg_proc p on p.oid = tg.tgfoid
            join pg_namespace n on n.oid = p.pronamespace
            where tg.tgrelid = t.oid and not tg.tgisinternal
              and n.nspname = 'private' and p.proname = 'guard_row_metadata')`,
    planted: ["bad_policy", "bad_table"],
  },
  {
    title: "toda tabela (exceto append-only) é auditada",
    sql: `select t.relname as v from (${PUBLIC_TABLES}) t
          where t.relname <> all (array[${appendOnlyList}])
            and not exists (
              select 1 from pg_trigger tg join pg_proc p on p.oid = tg.tgfoid
              join pg_namespace n on n.oid = p.pronamespace
              where tg.tgrelid = t.oid and not tg.tgisinternal
                and n.nspname = 'private' and p.proname = 'audit_row_change')`,
    planted: ["bad_policy", "bad_table"],
  },
  {
    title: "toda tabela (exceto append-only) tem created_at e updated_at",
    sql: `select t.relname as v from (${PUBLIC_TABLES}) t
          where t.relname <> all (array[${appendOnlyList}])
            and (select count(*) from pg_attribute a
                 where a.attrelid = t.oid and not a.attisdropped
                   and a.attname in ('created_at', 'updated_at')) <> 2`,
    planted: ["bad_table"],
  },
  {
    title: "views de public usam security_invoker (respeitam a RLS de quem consulta)",
    sql: `select c.relname as v from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind in ('v', 'm')
            and not coalesce('security_invoker=true' = any (c.reloptions), false)`,
    planted: ["bad_view"],
  },
  {
    title: "nenhuma função SECURITY DEFINER fica em public (exposta via RPC)",
    sql: `select p.proname as v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.prosecdef`,
    planted: ["bad_definer"],
  },
  {
    title: "toda função de public e private fixa o search_path",
    sql: `select n.nspname || '.' || p.proname as v from pg_proc p
          join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('public', 'private')
            and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) as c
                            where c like 'search_path=%')`,
    planted: ["private.bad_callable", "public.bad_definer"],
  },
  {
    title: "anon e authenticated não executam funções de private",
    sql: `select r.role || ':' || p.proname as v
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          cross join unnest(array['anon', 'authenticated']) as r(role)
          where n.nspname = 'private' and has_function_privilege(r.role, p.oid, 'execute')`,
    planted: ["anon:bad_callable", "authenticated:bad_callable"],
  },
  {
    // O EXECUTE para PUBLIC é padrão global do PostgreSQL (não revogado na fundação, para não
    // afetar extensões): toda função das migrações precisa revogá-lo explicitamente.
    title: "anon não executa nenhuma função de public ou private",
    sql: `select n.nspname || '.' || p.proname as v
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')`,
    planted: ["private.bad_callable", "public.bad_definer"],
  },
];

/** Objetos propositalmente inseguros, um ou mais por verificação. */
const PLANTED_VIOLATIONS = `
  create table public.bad_table (id uuid primary key, user_id uuid, name text, updated_at timestamptz);
  grant select on public.bad_table to anon;
  grant truncate on public.bad_table to authenticated;

  create table public.bad_policy (
    id uuid primary key default gen_random_uuid(),
    created_at timestamptz, updated_at timestamptz
  );
  alter table public.bad_policy enable row level security;
  create policy bad_open on public.bad_policy for select to public using (true);

  create view public.bad_view as select 1 as x;
  grant select on public.bad_view to anon;
  grant insert on public.bad_view to authenticated;

  create function public.bad_definer() returns int language sql security definer as 'select 1';

  create function private.bad_callable() returns int language sql as 'select 1';
  grant execute on function private.bad_callable() to authenticated;
`;

let db: Db;
let badDb: Db;

async function violations(target: Db, sql: string): Promise<string[]> {
  const result = await target.query<{ v: string }>(`select v from (${sql}) x order by v`);
  return result.rows.map((r) => r.v);
}

beforeAll(async () => {
  [db, badDb] = await Promise.all([createTestDatabase(), createTestDatabase()]);
  await badDb.exec(PLANTED_VIOLATIONS);
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([db?.close(), badDb?.close()]);
});

describe("invariantes de segurança (banco das migrações)", () => {
  it("há tabelas para verificar (sanidade)", async () => {
    const tables = await violations(db, `select t.relname as v from (${PUBLIC_TABLES}) t`);
    expect(tables).toEqual(
      expect.arrayContaining(["audit_log", "profiles", "categories", "transactions", "budgets"]),
    );
    const views = await violations(db, `select t.relname as v from (${PUBLIC_VIEWS}) t`);
    expect(views).toEqual(["monthly_category_totals"]);
  });

  it.each(CHECKS.map((c) => [c.title, c] as const))("%s", async (_title, check) => {
    expect(await violations(db, check.sql)).toEqual([]);
  });
});

describe("controle negativo: cada verificação detecta a violação plantada", () => {
  it.each(CHECKS.map((c) => [c.title, c] as const))("%s", async (_title, check) => {
    expect(await violations(badDb, check.sql)).toEqual([...check.planted].sort());
  });
});
