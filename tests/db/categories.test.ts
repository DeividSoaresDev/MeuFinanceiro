// public.categories: categorias iniciais no cadastro, RLS, restrições, arquivamento e auditoria.
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DEFAULT_CATEGORIES } from "../../src/modules/categories/domain/default-categories";
import {
  DB_SETUP_TIMEOUT_MS,
  asUser,
  createAuthUser,
  createTestDatabase,
  queryAs,
  type Db,
} from "./harness";

type CategoryRow = { id: string; kind: string; name: string; icon: string; sort_order: number };

let db: Db;
let alice: string;
let bob: string;

async function insertCategory(
  userId: string,
  values: { kind?: string; name: string; icon?: string; user_id?: string },
): Promise<string> {
  return asUser(db, userId, async (tx) => {
    const result = await tx.query<{ id: string }>(
      `insert into public.categories (user_id, kind, name, icon)
       values ($1, $2, $3, $4) returning id`,
      [values.user_id ?? userId, values.kind ?? "expense", values.name, values.icon ?? "other"],
    );
    const row = result.rows[0];
    if (!row) throw new Error("insert sem retorno");
    return row.id;
  });
}

beforeAll(async () => {
  db = await createTestDatabase();
  alice = await createAuthUser(db);
  bob = await createAuthUser(db);
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await db?.close();
});

describe("categorias iniciais", () => {
  it("o cadastro cria exatamente a lista de default-categories.ts", async () => {
    const rows = await queryAs<CategoryRow>(
      db,
      alice,
      "select kind, name, icon, sort_order from public.categories order by kind desc, sort_order",
    );
    const expected = [...DEFAULT_CATEGORIES]
      .sort((a, b) => (a.kind === b.kind ? a.sortOrder - b.sortOrder : a.kind < b.kind ? 1 : -1))
      .map((c) => ({ kind: c.kind, name: c.name, icon: c.icon, sort_order: c.sortOrder }));
    expect(rows).toEqual(expected);
  });

  it("cada usuário recebe as próprias categorias", async () => {
    const [counts] = await db
      .query<{ alice: number; bob: number }>(
        `select (select count(*)::int from public.categories where user_id = $1) as alice,
              (select count(*)::int from public.categories where user_id = $2) as bob`,
        [alice, bob],
      )
      .then((r) => r.rows);
    expect(counts).toEqual({ alice: DEFAULT_CATEGORIES.length, bob: DEFAULT_CATEGORIES.length });
  });
});

describe("isolamento (RLS)", () => {
  it("usuário vê só as próprias categorias", async () => {
    const owners = await queryAs<{ user_id: string }>(
      db,
      alice,
      "select distinct user_id from public.categories",
    );
    expect(owners).toEqual([{ user_id: alice }]);
  });

  it("anônimo não lê categorias", async () => {
    await expect(queryAs(db, null, "select * from public.categories")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("usuário não cria categoria em nome de outro", async () => {
    await expect(insertCategory(alice, { name: "Intrusa", user_id: bob })).rejects.toThrow(
      /row-level security/,
    );
  });

  it("usuário não altera nem apaga categoria de outro (0 linhas afetadas)", async () => {
    const affected = await asUser(db, alice, async (tx) => {
      const updated = await tx.query("update public.categories set name = 'X' where user_id = $1", [
        bob,
      ]);
      const deleted = await tx.query("delete from public.categories where user_id = $1", [bob]);
      return [updated.affectedRows, deleted.affectedRows];
    });
    expect(affected).toEqual([0, 0]);
  });
});

describe("restrições", () => {
  it("cria categoria personalizada", async () => {
    const id = await insertCategory(alice, { name: "Pets", icon: "pets" });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    ["tipo inválido", { kind: "transfer", name: "X" }, /categories_kind_check/],
    ["nome vazio", { name: "" }, /categories_name_check/],
    ["espaços nas pontas", { name: " Pets " }, /categories_name_check/],
    ["nome longo", { name: "x".repeat(41) }, /categories_name_check/],
    ["caractere de controle", { name: "Pe\nts" }, /categories_name_check/],
    ["ícone fora do formato", { name: "Y", icon: "Rocket!" }, /categories_icon_check/],
  ])("recusa %s", async (_case, values, error) => {
    await expect(insertCategory(alice, values)).rejects.toThrow(error);
  });

  it("nome repetido no mesmo tipo é recusado, sem diferenciar maiúsculas", async () => {
    await expect(insertCategory(alice, { name: "alimentação" })).rejects.toThrow(
      /categories_active_name_key/,
    );
  });

  it("o mesmo nome pode existir em tipos diferentes", async () => {
    // "Outros" já existe nos dois tipos nas categorias iniciais; aqui um nome novo.
    await insertCategory(alice, { name: "Presentes", kind: "expense" });
    await insertCategory(alice, { name: "Presentes", kind: "income" });
  });

  it("o tipo não pode ser alterado", async () => {
    await expect(
      asUser(db, alice, (tx) =>
        tx.query("update public.categories set kind = 'income' where name = 'Lazer'"),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("arquivamento e exclusão", () => {
  it("arquivar libera o nome para uma nova categoria ativa", async () => {
    await insertCategory(alice, { name: "Academia", icon: "fitness" });
    await asUser(db, alice, (tx) =>
      tx.query("update public.categories set archived_at = now() where name = 'Academia'"),
    );
    await insertCategory(alice, { name: "Academia", icon: "fitness" });
    const rows = await queryAs<{ archived: boolean }>(
      db,
      alice,
      "select archived_at is not null as archived from public.categories where name = 'Academia' order by created_at",
    );
    expect(rows.map((r) => r.archived).sort()).toEqual([false, true]);
  });

  it("categoria sem uso pode ser apagada, e a exclusão fica na auditoria", async () => {
    const id = await insertCategory(alice, { name: "Temporária" });
    await asUser(db, alice, (tx) => tx.query("delete from public.categories where id = $1", [id]));
    const audit = await queryAs<{ action: string; old_name: string }>(
      db,
      alice,
      `select action, old_data->>'name' as old_name from public.audit_log
       where table_name = 'categories' and record_id = $1 and action = 'DELETE'`,
      [id],
    );
    expect(audit).toEqual([{ action: "DELETE", old_name: "Temporária" }]);
  });

  it("excluir a conta apaga as categorias em cascata", async () => {
    const carol = await createAuthUser(db);
    await db.query("delete from auth.users where id = $1", [carol]);
    const [row] = (
      await db.query<{ n: number }>(
        "select count(*)::int as n from public.categories where user_id = $1",
        [carol],
      )
    ).rows;
    expect(row?.n).toBe(0);
  });
});
