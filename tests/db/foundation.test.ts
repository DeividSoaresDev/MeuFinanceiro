// Migração de fundação: privilégios padrão, esquema private, guard_row_metadata e auditoria.
// Usa uma tabela de teste (`test_items`) criada aqui, montada pelo padrão documentado na
// migração para toda tabela de usuário. O PGlite devolve timestamptz como Date (instante do
// banco, não data de calendário do app — por isso Date é aceitável aqui).
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  DB_SETUP_TIMEOUT_MS,
  asUser,
  createAuthUser,
  createTestDatabase,
  queryAs,
  type Db,
} from "./harness";

let db: Db;
let alice: string;
let bob: string;

type Item = { id: string; user_id: string; name: string; created_at: Date; updated_at: Date };
type AuditRow = {
  user_id: string;
  table_name: string;
  record_id: string;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_by: string | null;
};

const TEST_TABLE = `
  create table public.test_items (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    name text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  alter table public.test_items enable row level security;
  revoke all on table public.test_items from anon, authenticated;
  grant select, insert, update, delete on table public.test_items to authenticated;
  create policy test_items_select on public.test_items for select to authenticated
    using ((select auth.uid()) = user_id);
  create policy test_items_insert on public.test_items for insert to authenticated
    with check ((select auth.uid()) = user_id);
  create policy test_items_update on public.test_items for update to authenticated
    using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  create policy test_items_delete on public.test_items for delete to authenticated
    using ((select auth.uid()) = user_id);
  create trigger guard_row_metadata before insert or update on public.test_items
    for each row execute function private.guard_row_metadata();
  create trigger audit_row_change after insert or update or delete on public.test_items
    for each row execute function private.audit_row_change();
`;

async function insertItem(userId: string, name: string, extra = ""): Promise<Item> {
  const rows = await queryAs<Item>(
    db,
    userId,
    `insert into public.test_items (user_id, name${extra ? ", created_at, updated_at" : ""})
     values ($1, $2${extra ? `, ${extra}` : ""}) returning *`,
    [userId, name],
  );
  const row = rows[0];
  if (!row) throw new Error("insert não retornou a linha");
  return row;
}

async function auditFor(recordId: string): Promise<AuditRow[]> {
  const result = await db.query<AuditRow>(
    "select * from public.audit_log where record_id = $1 order by id",
    [recordId],
  );
  return result.rows;
}

beforeAll(async () => {
  db = await createTestDatabase();
  await db.exec(TEST_TABLE);
  alice = await createAuthUser(db);
  bob = await createAuthUser(db);
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await db?.close();
});

describe("privilégios padrão do esquema public", () => {
  it("tabela nova não fica acessível a anon nem a authenticated por omissão", async () => {
    await db.exec("create table public.default_privileges_probe (id int)");
    const result = await db.query<{ role: string; privileges: string[] }>(`
      select r.role,
        array(select p from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) as p
              where has_table_privilege(r.role, 'public.default_privileges_probe', p)) as privileges
      from unnest(array['anon', 'authenticated']) as r(role)
    `);
    expect(result.rows).toEqual([
      { role: "anon", privileges: [] },
      { role: "authenticated", privileges: [] },
    ]);
    await db.exec("drop table public.default_privileges_probe");
  });

  it("função nova continua executável por PUBLIC (padrão global do PostgreSQL, não revogado)", async () => {
    // De propósito: revogar globalmente afetaria funções de extensões no Supabase. Cada função
    // das migrações revoga o próprio EXECUTE, e security-invariants.test.ts detecta esquecimentos.
    await db.exec(
      "create function public.default_privileges_fn() returns int language sql as 'select 1'",
    );
    const result = await db.query<{ anon: boolean }>(
      "select has_function_privilege('anon', 'public.default_privileges_fn()', 'execute') as anon",
    );
    expect(result.rows[0]).toEqual({ anon: true });
    await db.exec("drop function public.default_privileges_fn()");
  });
});

describe("audit_log para a service_role", () => {
  it("a service_role só lê (append-only também no backend)", async () => {
    const result = await db.query<{ privilege: string; granted: boolean }>(`
      select p as privilege, has_table_privilege('service_role', 'public.audit_log', p) as granted
      from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p
    `);
    expect(result.rows).toEqual([
      { privilege: "SELECT", granted: true },
      { privilege: "INSERT", granted: false },
      { privilege: "UPDATE", granted: false },
      { privilege: "DELETE", granted: false },
      { privilege: "TRUNCATE", granted: false },
    ]);
  });
});

describe("esquema private", () => {
  it("papéis da API não têm USAGE no esquema", async () => {
    const result = await db.query<{ anon: boolean; authenticated: boolean }>(`
      select has_schema_privilege('anon', 'private', 'usage') as anon,
             has_schema_privilege('authenticated', 'private', 'usage') as authenticated
    `);
    expect(result.rows[0]).toEqual({ anon: false, authenticated: false });
  });

  it("usuário autenticado não consegue chamar funções de private", async () => {
    await expect(queryAs(db, alice, "select private.guard_row_metadata()")).rejects.toThrow(
      /permission denied for schema private/,
    );
  });

  it("os triggers de private disparam mesmo assim nas escritas do usuário", async () => {
    const item = await insertItem(alice, "trigger dispara");
    expect(await auditFor(item.id)).toHaveLength(1);
  });

  it("funções de private fixam search_path vazio", async () => {
    const result = await db.query<{ proname: string; proconfig: string[] | null }>(`
      select p.proname, p.proconfig from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' order by p.proname
    `);
    expect(result.rows.length).toBeGreaterThan(0);
    for (const row of result.rows) {
      expect(row.proconfig, row.proname).toContain('search_path=""');
    }
  });
});

describe("guard_row_metadata", () => {
  it("ignora created_at e updated_at enviados pelo cliente no insert", async () => {
    const item = await insertItem(alice, "datas forjadas", "'2000-01-01', '2000-01-01'");
    expect(item.created_at.getUTCFullYear()).toBeGreaterThan(2000);
    expect(item.updated_at.getUTCFullYear()).toBeGreaterThan(2000);
  });

  it("preserva created_at e renova updated_at no update", async () => {
    const item = await insertItem(alice, "original");
    const [updated] = await queryAs<Item>(
      db,
      alice,
      `update public.test_items set name = 'alterado', created_at = '2000-01-01', updated_at = '2000-01-01'
       where id = $1 returning *`,
      [item.id],
    );
    expect(updated?.created_at).toEqual(item.created_at);
    expect(updated?.updated_at.getTime()).toBeGreaterThanOrEqual(item.updated_at.getTime());
    expect(updated?.updated_at.getUTCFullYear()).toBeGreaterThan(2000);
  });

  it("impede trocar o dono (user_id) de uma linha", async () => {
    const item = await insertItem(alice, "não transferível");
    // A política de UPDATE já bloquearia (with check), mas o trigger barra até para quem ignora
    // a RLS (service_role, postgres).
    await expect(
      db.query("update public.test_items set user_id = $1 where id = $2", [bob, item.id]),
    ).rejects.toThrow(/user_id .* não pode ser alterada/);
  });

  it("impede alterar o id", async () => {
    const item = await insertItem(alice, "id fixo");
    await expect(
      db.query("update public.test_items set id = gen_random_uuid() where id = $1", [item.id]),
    ).rejects.toThrow(/id .* não pode ser alterada/);
  });
});

describe("auditoria", () => {
  it("registra insert, update e delete com dono, autor e dados", async () => {
    const item = await insertItem(alice, "auditado");
    await queryAs(db, alice, "update public.test_items set name = 'auditado 2' where id = $1", [
      item.id,
    ]);
    await queryAs(db, alice, "delete from public.test_items where id = $1", [item.id]);

    const rows = await auditFor(item.id);
    expect(rows.map((r) => r.action)).toEqual(["INSERT", "UPDATE", "DELETE"]);
    for (const row of rows) {
      expect(row).toMatchObject({ user_id: alice, changed_by: alice, table_name: "test_items" });
    }
    expect(rows[0]?.old_data).toBeNull();
    expect(rows[0]?.new_data).toMatchObject({ name: "auditado" });
    expect(rows[1]?.old_data).toMatchObject({ name: "auditado" });
    expect(rows[1]?.new_data).toMatchObject({ name: "auditado 2" });
    expect(rows[2]?.old_data).toMatchObject({ name: "auditado 2" });
    expect(rows[2]?.new_data).toBeNull();
  });

  it("não registra update sem mudança real", async () => {
    const item = await insertItem(alice, "sem mudança");
    await queryAs(db, alice, "update public.test_items set name = name where id = $1", [item.id]);
    expect((await auditFor(item.id)).map((r) => r.action)).toEqual(["INSERT"]);
  });

  it("changed_by fica nulo em alterações do sistema (sem usuário na requisição)", async () => {
    const result = await db.query<Item>(
      "insert into public.test_items (user_id, name) values ($1, 'sistema') returning *",
      [alice],
    );
    const [row] = await auditFor(result.rows[0]?.id ?? "");
    expect(row).toMatchObject({ user_id: alice, changed_by: null });
  });

  it("cada usuário lê só o próprio histórico", async () => {
    const aliceItem = await insertItem(alice, "da alice");
    const bobItem = await insertItem(bob, "do bob");

    const seenByBob = await queryAs<AuditRow>(db, bob, "select * from public.audit_log");
    expect(seenByBob.length).toBeGreaterThan(0);
    expect(seenByBob.every((r) => r.user_id === bob)).toBe(true);
    expect(seenByBob.some((r) => r.record_id === aliceItem.id)).toBe(false);
    expect(seenByBob.some((r) => r.record_id === bobItem.id)).toBe(true);
  });

  it("anônimo não lê o histórico", async () => {
    await expect(queryAs(db, null, "select * from public.audit_log")).rejects.toThrow(
      /permission denied for table audit_log/,
    );
  });

  it.each([
    [
      "insert",
      "insert into public.audit_log (user_id, table_name, record_id, action, new_data) values (auth.uid(), 'x', gen_random_uuid(), 'INSERT', '{}')",
    ],
    ["update", "update public.audit_log set table_name = 'adulterado'"],
    ["delete", "delete from public.audit_log"],
    ["truncate", "truncate public.audit_log"],
  ])("usuário não consegue %s em audit_log", async (_op, sql) => {
    await expect(queryAs(db, alice, sql)).rejects.toThrow(/permission denied for table audit_log/);
  });

  it("exclusão da conta apaga dados e histórico em cascata, sem erro", async () => {
    const carol = await createAuthUser(db);
    const item = await insertItem(carol, "da carol");
    expect(await auditFor(item.id)).toHaveLength(1);

    await db.query("delete from auth.users where id = $1", [carol]);

    const left = await db.query<{ items: number; audit: number }>(
      `select (select count(*)::int from public.test_items where user_id = $1) as items,
              (select count(*)::int from public.audit_log where user_id = $1) as audit`,
      [carol],
    );
    expect(left.rows[0]).toEqual({ items: 0, audit: 0 });
  });

  it("recusa ser usada numa tabela sem a coluna de dono", async () => {
    await db.exec(`
      create table public.no_owner (id uuid primary key default gen_random_uuid());
      create trigger audit_row_change after insert on public.no_owner
        for each row execute function private.audit_row_change();
    `);
    await expect(db.query("insert into public.no_owner default values")).rejects.toThrow(
      /precisa das colunas id e user_id/,
    );
    await db.exec("drop table public.no_owner");
  });

  it("restrição de coerência entre ação e dados", async () => {
    await expect(
      db.query(
        "insert into public.audit_log (user_id, table_name, record_id, action, old_data, new_data) values ($1, 'x', gen_random_uuid(), 'INSERT', '{}', '{}')",
        [alice],
      ),
    ).rejects.toThrow(/audit_log_data_matches_action/);
  });
});

describe("RLS da tabela de teste segue o padrão", () => {
  it("usuário não lê, altera nem apaga linhas de outro", async () => {
    const item = await insertItem(alice, "privado");
    expect(
      await queryAs(db, bob, "select * from public.test_items where id = $1", [item.id]),
    ).toEqual([]);

    await asUser(db, bob, async (tx) => {
      const upd = await tx.query("update public.test_items set name = 'invadido' where id = $1", [
        item.id,
      ]);
      const del = await tx.query("delete from public.test_items where id = $1", [item.id]);
      expect(upd.affectedRows).toBe(0);
      expect(del.affectedRows).toBe(0);
    });
    const still = await db.query<Item>("select * from public.test_items where id = $1", [item.id]);
    expect(still.rows[0]?.name).toBe("privado");
  });

  it("usuário não insere linha em nome de outro", async () => {
    await expect(
      queryAs(db, bob, "insert into public.test_items (user_id, name) values ($1, 'forjado')", [
        alice,
      ]),
    ).rejects.toThrow(/row-level security/);
  });
});
