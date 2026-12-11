// public.filtered_transactions / public.transaction_totals: filtros, busca literal, isolamento
// e totais calculados no banco. Valores fictícios.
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
const ids: Record<string, string> = {};

async function categoryId(userId: string, kind: string, name: string): Promise<string> {
  const [row] = (
    await db.query<{ id: string }>(
      "select id from public.categories where user_id = $1 and kind = $2 and name = $3",
      [userId, kind, name],
    )
  ).rows;
  if (!row) throw new Error(`categoria ${name} não encontrada`);
  return row.id;
}

async function add(
  userId: string,
  kind: "income" | "expense",
  category: string,
  amount: number,
  occurredOn: string,
  description: string | null,
) {
  await asUser(db, userId, (tx) =>
    tx.query(
      `insert into public.transactions (user_id, kind, amount, description, category_id, occurred_on)
       values ($1, $2, $3, $4, $5, $6)`,
      [userId, kind, amount, description, category, occurredOn],
    ),
  );
}

type Filters = {
  from?: string;
  to?: string;
  kind?: string | null;
  category?: string | null;
  search?: string | null;
};

function args(f: Filters) {
  return [
    f.from ?? "2026-11-01",
    f.to ?? "2026-11-30",
    f.kind ?? null,
    f.category ?? null,
    f.search ?? null,
  ];
}

async function descriptions(userId: string, f: Filters = {}) {
  const rows = await queryAs<{ description: string | null }>(
    db,
    userId,
    `select description from public.filtered_transactions($1, $2, $3, $4, $5)
     order by occurred_on, description`,
    args(f),
  );
  return rows.map((r) => r.description);
}

async function totals(userId: string, f: Filters = {}) {
  return queryAs<{ kind: string; total: string; transaction_count: number }>(
    db,
    userId,
    `select kind, total::text, transaction_count
     from public.transaction_totals($1, $2, $3, $4, $5) order by kind`,
    args(f),
  );
}

beforeAll(async () => {
  db = await createTestDatabase();
  alice = await createAuthUser(db);
  bob = await createAuthUser(db);
  ids.salary = await categoryId(alice, "income", "Salário");
  ids.food = await categoryId(alice, "expense", "Alimentação");
  ids.housing = await categoryId(alice, "expense", "Moradia");
  ids.leisure = await categoryId(alice, "expense", "Lazer");

  await add(alice, "income", ids.salary, 250000, "2026-11-05", "Salário de novembro");
  await add(alice, "expense", ids.housing, 100000, "2026-11-10", "Aluguel");
  await add(alice, "expense", ids.food, 20000, "2026-11-01", "Mercado do bairro");
  await add(alice, "expense", ids.food, 15000, "2026-11-30", null);
  await add(alice, "expense", ids.leisure, 4000, "2026-11-12", "Desconto 100% no app_x");
  await add(alice, "expense", ids.food, 7777, "2026-10-31", "Mercado de outubro");
  await add(
    bob,
    "expense",
    await categoryId(bob, "expense", "Alimentação"),
    999,
    "2026-11-02",
    "Mercado do Bob",
  );
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await db?.close();
});

describe("filtered_transactions", () => {
  it("período inclui as duas pontas e só as do usuário", async () => {
    expect(await descriptions(alice)).toEqual([
      "Mercado do bairro",
      "Salário de novembro",
      "Aluguel",
      "Desconto 100% no app_x",
      null,
    ]);
  });

  it("filtra por tipo", async () => {
    expect(await descriptions(alice, { kind: "income" })).toEqual(["Salário de novembro"]);
  });

  it("filtra por categoria", async () => {
    expect(await descriptions(alice, { category: ids.food })).toEqual(["Mercado do bairro", null]);
  });

  it("busca na descrição sem diferenciar maiúsculas", async () => {
    expect(await descriptions(alice, { search: "MERCADO" })).toEqual(["Mercado do bairro"]);
  });

  it("busca também no nome da categoria (inclui lançamento sem descrição)", async () => {
    expect(await descriptions(alice, { search: "alimenta" })).toEqual(["Mercado do bairro", null]);
  });

  it("%, _ e \\ são literais na busca", async () => {
    expect(await descriptions(alice, { search: "100%" })).toEqual(["Desconto 100% no app_x"]);
    expect(await descriptions(alice, { search: "app_x" })).toEqual(["Desconto 100% no app_x"]);
    expect(await descriptions(alice, { search: "%" })).toEqual(["Desconto 100% no app_x"]);
    expect(await descriptions(alice, { search: "_" })).toEqual(["Desconto 100% no app_x"]);
    expect(await descriptions(alice, { search: "\\" })).toEqual([]);
  });

  it("busca vazia ou só com espaços não filtra", async () => {
    expect(await descriptions(alice, { search: "   " })).toHaveLength(5);
  });

  it("combina filtros", async () => {
    expect(
      await descriptions(alice, { kind: "expense", category: ids.food, search: "bairro" }),
    ).toEqual(["Mercado do bairro"]);
  });

  it("o outro usuário não aparece nem buscando pelo texto dele", async () => {
    expect(await descriptions(alice, { search: "Bob" })).toEqual([]);
    expect(await descriptions(bob)).toEqual(["Mercado do Bob"]);
  });

  it("anônimo não executa", async () => {
    await expect(
      queryAs(db, null, "select * from public.filtered_transactions('2026-11-01', '2026-11-30')"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("transaction_totals", () => {
  it("soma receitas e despesas do conjunto filtrado (R$ 2.500 − R$ 1.390 = R$ 1.110)", async () => {
    expect(await totals(alice)).toEqual([
      { kind: "expense", total: "139000", transaction_count: 4 },
      { kind: "income", total: "250000", transaction_count: 1 },
    ]);
  });

  it("usa exatamente os mesmos filtros da lista", async () => {
    expect(await totals(alice, { search: "mercado" })).toEqual([
      { kind: "expense", total: "20000", transaction_count: 1 },
    ]);
    expect(await totals(alice, { from: "2026-10-01", to: "2026-10-31" })).toEqual([
      { kind: "expense", total: "7777", transaction_count: 1 },
    ]);
  });

  it("período sem lançamentos não devolve linhas (nada é inventado)", async () => {
    expect(await totals(alice, { from: "2025-01-01", to: "2025-01-31" })).toEqual([]);
  });

  it("anônimo não executa", async () => {
    await expect(
      queryAs(db, null, "select * from public.transaction_totals('2026-11-01', '2026-11-30')"),
    ).rejects.toThrow(/permission denied/);
  });
});
