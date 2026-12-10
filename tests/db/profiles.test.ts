// public.profiles: criação no cadastro, RLS, privilégios por coluna, restrições e auditoria.
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  DB_SETUP_TIMEOUT_MS,
  asUser,
  createAuthUser,
  createTestDatabase,
  queryAs,
  type Db,
} from "./harness";

type Profile = {
  id: string;
  display_name: string | null;
  default_currency: string;
  created_at: Date;
  updated_at: Date;
};

let db: Db;
let alice: string;
let bob: string;

async function profileOf(userId: string): Promise<Profile | undefined> {
  const result = await db.query<Profile>("select * from public.profiles where id = $1", [userId]);
  return result.rows[0];
}

beforeAll(async () => {
  db = await createTestDatabase();
  alice = await createAuthUser(db, { metadata: { display_name: "Alice Fictícia" } });
  bob = await createAuthUser(db, { metadata: { display_name: "Bob Fictício" } });
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await db?.close();
});

describe("criação do perfil no cadastro", () => {
  it("cria o perfil com o nome informado e BRL como moeda padrão", async () => {
    expect(await profileOf(alice)).toMatchObject({
      id: alice,
      display_name: "Alice Fictícia",
      default_currency: "BRL",
    });
  });

  it.each([
    ["sem metadados", {}, null],
    ["nome vazio", { display_name: "" }, null],
    ["só espaços", { display_name: "   \t " }, null],
    ["espaços nas pontas e repetidos", { display_name: "  Ana   Maria  " }, "Ana Maria"],
    // \u0000 nem chega aqui: o jsonb do PostgreSQL recusa esse escape.
    ["caracteres de controle", { display_name: "Ana\u001b\nMaria\u0007" }, "Ana Maria"],
    ["nome não textual", { display_name: 42 }, "42"],
  ])("normaliza o nome: %s", async (_case, metadata, expected) => {
    const id = await createAuthUser(db, { metadata });
    expect((await profileOf(id))?.display_name).toBe(expected);
  });

  it("corta nomes longos em 80 caracteres em vez de recusar o cadastro", async () => {
    const id = await createAuthUser(db, { metadata: { display_name: "x".repeat(500) } });
    expect((await profileOf(id))?.display_name).toBe("x".repeat(80));
  });

  it("registra a criação na auditoria como ação do sistema", async () => {
    const result = await db.query<{ action: string; changed_by: string | null }>(
      "select action, changed_by from public.audit_log where table_name = 'profiles' and record_id = $1",
      [alice],
    );
    expect(result.rows).toEqual([{ action: "INSERT", changed_by: null }]);
  });
});

describe("RLS e privilégios", () => {
  it("usuário lê só o próprio perfil", async () => {
    const rows = await queryAs<Profile>(db, alice, "select * from public.profiles");
    expect(rows.map((r) => r.id)).toEqual([alice]);
  });

  it("anônimo não lê perfis", async () => {
    await expect(queryAs(db, null, "select * from public.profiles")).rejects.toThrow(
      /permission denied for table profiles/,
    );
  });

  it("usuário altera o próprio nome e moeda", async () => {
    const [row] = await queryAs<Profile>(
      db,
      alice,
      "update public.profiles set display_name = 'Alice Renomeada', default_currency = 'USD' where id = auth.uid() returning *",
    );
    expect(row).toMatchObject({ display_name: "Alice Renomeada", default_currency: "USD" });
  });

  it("usuário não altera o perfil de outro", async () => {
    await asUser(db, alice, async (tx) => {
      const result = await tx.query(
        "update public.profiles set display_name = 'Invadido' where id = $1",
        [bob],
      );
      expect(result.affectedRows).toBe(0);
    });
    expect((await profileOf(bob))?.display_name).toBe("Bob Fictício");
  });

  it.each([
    ["id", "update public.profiles set id = gen_random_uuid() where id = auth.uid()"],
    ["created_at", "update public.profiles set created_at = now() where id = auth.uid()"],
    ["updated_at", "update public.profiles set updated_at = now() where id = auth.uid()"],
  ])("usuário não grava a coluna %s", async (_col, sql) => {
    await expect(queryAs(db, alice, sql)).rejects.toThrow(/permission denied for table profiles/);
  });

  it("usuário não cria perfis (nem o próprio, nem de outro)", async () => {
    await expect(
      queryAs(db, alice, "insert into public.profiles (id) values (auth.uid())"),
    ).rejects.toThrow(/permission denied for table profiles/);
  });

  it("usuário não apaga perfis", async () => {
    await expect(
      queryAs(db, alice, "delete from public.profiles where id = auth.uid()"),
    ).rejects.toThrow(/permission denied for table profiles/);
  });

  it("anônimo não altera perfis", async () => {
    await expect(
      queryAs(db, null, "update public.profiles set display_name = 'x'"),
    ).rejects.toThrow(/permission denied for table profiles/);
  });
});

describe("restrições", () => {
  it.each([
    ["nome vazio", "display_name = ''", /profiles_display_name_check/],
    ["nome com espaço na ponta", "display_name = ' Alice'", /profiles_display_name_check/],
    ["nome longo", `display_name = '${"x".repeat(81)}'`, /profiles_display_name_check/],
    ["nome com quebra de linha", "display_name = E'Ali\\nce'", /profiles_display_name_check/],
    ["moeda minúscula", "default_currency = 'brl'", /profiles_default_currency_check/],
    ["moeda com 4 letras", "default_currency = 'BRLX'", /profiles_default_currency_check/],
  ])("recusa %s", async (_case, assignment, error) => {
    await expect(
      queryAs(db, alice, `update public.profiles set ${assignment} where id = auth.uid()`),
    ).rejects.toThrow(error);
  });
});

describe("ciclo de vida", () => {
  it("alteração do perfil entra na auditoria com o autor", async () => {
    const id = await createAuthUser(db, { metadata: { display_name: "Antes" } });
    await queryAs(
      db,
      id,
      "update public.profiles set display_name = 'Depois' where id = auth.uid()",
    );
    const result = await db.query<{
      action: string;
      changed_by: string | null;
      old_data: { display_name: string };
      new_data: { display_name: string };
    }>(
      "select action, changed_by, old_data, new_data from public.audit_log where table_name = 'profiles' and record_id = $1 and action = 'UPDATE'",
      [id],
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      changed_by: id,
      old_data: { display_name: "Antes" },
      new_data: { display_name: "Depois" },
    });
  });

  it("excluir a conta apaga o perfil e o histórico", async () => {
    const id = await createAuthUser(db, { metadata: { display_name: "Temporária" } });
    await db.query("delete from auth.users where id = $1", [id]);
    const result = await db.query<{ profiles: number; audit: number }>(
      `select (select count(*)::int from public.profiles where id = $1) as profiles,
              (select count(*)::int from public.audit_log where user_id = $1) as audit`,
      [id],
    );
    expect(result.rows[0]).toEqual({ profiles: 0, audit: 0 });
  });
});
