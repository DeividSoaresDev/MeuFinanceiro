// public.transactions: restrições, categoria do mesmo usuário e tipo, RLS, exclusão definitiva
// auditada e cascata ao excluir a conta. Valores fictícios, só para teste.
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

type NewTransaction = {
  kind?: string;
  amount?: number | string;
  currency?: string;
  description?: string;
  category_id?: string;
  occurred_on?: string;
  user_id?: string;
};

async function categoryId(userId: string, kind: string, name: string): Promise<string> {
  const [row] = await db
    .query<{ id: string }>(
      "select id from public.categories where user_id = $1 and kind = $2 and name = $3",
      [userId, kind, name],
    )
    .then((r) => r.rows);
  if (!row) throw new Error(`categoria ${name} não encontrada`);
  return row.id;
}

async function insertTransaction(userId: string, values: NewTransaction = {}): Promise<string> {
  const kind = values.kind ?? "expense";
  const category =
    values.category_id ??
    (await categoryId(
      userId,
      kind === "income" ? "income" : "expense",
      kind === "income" ? "Salário" : "Alimentação",
    ));
  return asUser(db, userId, async (tx) => {
    const result = await tx.query<{ id: string }>(
      `insert into public.transactions
         (user_id, kind, amount, currency, description, category_id, occurred_on)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [
        values.user_id ?? userId,
        kind,
        values.amount ?? 1000,
        values.currency ?? "BRL",
        values.description ?? "Mercado",
        category,
        values.occurred_on ?? "2026-12-05",
      ],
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

describe("registro de movimentações", () => {
  it("registra despesa e receita com as categorias do próprio usuário", async () => {
    await insertTransaction(alice, { kind: "expense", amount: 4590 });
    await insertTransaction(alice, { kind: "income", amount: 250000, description: "Salário" });
    const rows = await queryAs<{ kind: string; amount: string; currency: string }>(
      db,
      alice,
      "select kind, amount::text, currency from public.transactions order by kind",
    );
    expect(rows).toEqual([
      { kind: "expense", amount: "4590", currency: "BRL" },
      { kind: "income", amount: "250000", currency: "BRL" },
    ]);
  });

  it.each([
    ["valor zero", { amount: 0 }, /transactions_amount_check/],
    ["valor negativo", { amount: -100 }, /transactions_amount_check/],
    ["valor acima do teto", { amount: "100000000001" }, /transactions_amount_check/],
    ["valor fracionário", { amount: "10.5" }, /invalid input syntax for type bigint/],
    ["tipo inválido", { kind: "transfer" }, /transactions_kind_check|transactions_category_fkey/],
    ["moeda fora do formato", { currency: "real" }, /transactions_currency_check/],
    ["descrição vazia", { description: "" }, /transactions_description_check/],
    [
      "descrição com espaços nas pontas",
      { description: " Mercado" },
      /transactions_description_check/,
    ],
    ["descrição longa", { description: "x".repeat(121) }, /transactions_description_check/],
    ["descrição com controle", { description: "Mer\ncado" }, /transactions_description_check/],
    ["data absurda", { occurred_on: "1900-01-01" }, /transactions_occurred_on_check/],
  ])("recusa %s", async (_case, values, error) => {
    await expect(insertTransaction(alice, values)).rejects.toThrow(error);
  });

  it("aceita o teto exato de R$ 1 bilhão", async () => {
    await insertTransaction(alice, { amount: "100000000000", description: "Teto" });
  });

  it("a descrição é opcional (nula quando não informada)", async () => {
    const food = await categoryId(alice, "expense", "Alimentação");
    const rows = await asUser(db, alice, async (tx) => {
      const result = await tx.query<{ description: string | null }>(
        `insert into public.transactions (user_id, kind, amount, category_id, occurred_on)
         values ($1, 'expense', 990, $2, '2026-12-06') returning description`,
        [alice, food],
      );
      return result.rows;
    });
    expect(rows).toEqual([{ description: null }]);
  });
});

describe("categoria do mesmo usuário e do mesmo tipo (FK composta)", () => {
  it("recusa despesa com categoria de receita", async () => {
    const salary = await categoryId(alice, "income", "Salário");
    await expect(
      insertTransaction(alice, { kind: "expense", category_id: salary }),
    ).rejects.toThrow(/transactions_category_fkey/);
  });

  it("recusa categoria de outro usuário", async () => {
    const bobFood = await categoryId(bob, "expense", "Alimentação");
    await expect(insertTransaction(alice, { category_id: bobFood })).rejects.toThrow(
      /transactions_category_fkey/,
    );
  });

  it("trocar o tipo sem trocar a categoria é recusado", async () => {
    const id = await insertTransaction(alice, { description: "Troca de tipo" });
    await expect(
      asUser(db, alice, (tx) =>
        tx.query("update public.transactions set kind = 'income' where id = $1", [id]),
      ),
    ).rejects.toThrow(/transactions_category_fkey/);
  });

  it("categoria em uso não pode ser apagada; arquivada, continua na movimentação", async () => {
    const transport = await categoryId(alice, "expense", "Transporte");
    await insertTransaction(alice, { category_id: transport, description: "Ônibus" });
    await expect(
      asUser(db, alice, (tx) =>
        tx.query("delete from public.categories where id = $1", [transport]),
      ),
    ).rejects.toThrow(/transactions_category_fkey/);

    await asUser(db, alice, (tx) =>
      tx.query("update public.categories set archived_at = now() where id = $1", [transport]),
    );
    const rows = await queryAs<{ name: string }>(
      db,
      alice,
      `select c.name from public.transactions t join public.categories c on c.id = t.category_id
       where t.description = 'Ônibus'`,
    );
    expect(rows).toEqual([{ name: "Transporte" }]);
  });
});

describe("isolamento (RLS) e privilégios", () => {
  it("usuário vê só as próprias movimentações", async () => {
    await insertTransaction(bob, { description: "Do Bob" });
    const owners = await queryAs<{ user_id: string }>(
      db,
      alice,
      "select distinct user_id from public.transactions",
    );
    expect(owners).toEqual([{ user_id: alice }]);
  });

  it("anônimo não lê movimentações", async () => {
    await expect(queryAs(db, null, "select * from public.transactions")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("usuário não registra movimentação em nome de outro", async () => {
    const bobFood = await categoryId(bob, "expense", "Alimentação");
    await expect(insertTransaction(alice, { user_id: bob, category_id: bobFood })).rejects.toThrow(
      /row-level security/,
    );
  });

  it("usuário não altera nem apaga movimentação de outro (0 linhas afetadas)", async () => {
    const affected = await asUser(db, alice, async (tx) => {
      const updated = await tx.query(
        "update public.transactions set amount = 1 where user_id = $1",
        [bob],
      );
      const deleted = await tx.query("delete from public.transactions where user_id = $1", [bob]);
      return [updated.affectedRows, deleted.affectedRows];
    });
    expect(affected).toEqual([0, 0]);
  });

  it("a moeda não é alterável pela API", async () => {
    await expect(
      asUser(db, alice, (tx) => tx.query("update public.transactions set currency = 'USD'")),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("edição e exclusão auditadas", () => {
  it("a edição registra o valor anterior e o novo", async () => {
    const id = await insertTransaction(alice, { amount: 2000, description: "Farmácia" });
    await asUser(db, alice, (tx) =>
      tx.query("update public.transactions set amount = 2500 where id = $1", [id]),
    );
    const audit = await queryAs<{ old_amount: string; new_amount: string; changed_by: string }>(
      db,
      alice,
      `select old_data->>'amount' as old_amount, new_data->>'amount' as new_amount, changed_by
       from public.audit_log where table_name = 'transactions' and record_id = $1 and action = 'UPDATE'`,
      [id],
    );
    expect(audit).toEqual([{ old_amount: "2000", new_amount: "2500", changed_by: alice }]);
  });

  it("a exclusão é definitiva e o registro anterior fica no audit_log", async () => {
    const id = await insertTransaction(alice, { amount: 3300, description: "Cinema" });
    await asUser(db, alice, (tx) =>
      tx.query("delete from public.transactions where id = $1", [id]),
    );

    const remaining = await queryAs(db, alice, "select 1 from public.transactions where id = $1", [
      id,
    ]);
    expect(remaining).toEqual([]);

    const audit = await queryAs<{ description: string; amount: string }>(
      db,
      alice,
      `select old_data->>'description' as description, old_data->>'amount' as amount
       from public.audit_log where table_name = 'transactions' and record_id = $1 and action = 'DELETE'`,
      [id],
    );
    expect(audit).toEqual([{ description: "Cinema", amount: "3300" }]);
  });

  it("excluir a conta apaga movimentações, categorias e histórico", async () => {
    const carol = await createAuthUser(db);
    await insertTransaction(carol, { description: "Da Carol" });
    await db.query("delete from auth.users where id = $1", [carol]);
    const [row] = (
      await db.query<{ n: number }>(
        `select (select count(*) from public.transactions where user_id = $1)
              + (select count(*) from public.categories where user_id = $1)
              + (select count(*) from public.audit_log where user_id = $1) as n`,
        [carol],
      )
    ).rows;
    expect(Number(row?.n)).toBe(0);
  });
});
