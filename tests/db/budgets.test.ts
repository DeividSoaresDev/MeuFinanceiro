// public.budgets (limites recorrentes que nunca reescrevem meses passados) e a view
// monthly_category_totals (resultado do mês = receitas − despesas). Valores fictícios.
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  addMonthsToYearMonth,
  todayInAppTimeZone,
  toYearMonth,
  yearMonthOf,
  type YearMonth,
} from "../../src/shared/lib/dates";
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
let currentMonth: YearMonth;
let previousMonth: YearMonth;
let twoMonthsAgo: YearMonth;
let nextMonth: YearMonth;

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

async function setBudget(
  userId: string,
  category: string,
  startsMonth: string,
  amount: number | null,
): Promise<void> {
  await asUser(db, userId, (tx) =>
    tx.query(
      `insert into public.budgets (user_id, category_id, starts_month, amount)
       values ($1, $2, $3, $4)
       on conflict (user_id, category_id, starts_month) do update set amount = excluded.amount`,
      [userId, category, startsMonth, amount],
    ),
  );
}

/**
 * Simula uma linha criada num mês que já passou: grava com os triggers desligados
 * (session_replication_role = replica, só para o superusuário do teste).
 */
async function insertPastBudget(
  userId: string,
  category: string,
  startsMonth: string,
  amount: number | null,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec("set local session_replication_role = replica");
    await tx.query(
      "insert into public.budgets (user_id, category_id, starts_month, amount) values ($1, $2, $3, $4)",
      [userId, category, startsMonth, amount],
    );
  });
}

/** Limite efetivo de um mês, pela regra do modelo: maior starts_month <= mês. */
async function effectiveLimit(userId: string, category: string, month: string) {
  const rows = await queryAs<{ amount: string | null }>(
    db,
    userId,
    `select amount::text from public.budgets
     where category_id = $1 and starts_month <= $2
     order by starts_month desc limit 1`,
    [category, month],
  );
  return rows.length === 0 ? "nenhum" : (rows[0]?.amount ?? null);
}

async function insertTransaction(
  userId: string,
  kind: "income" | "expense",
  category: string,
  amount: number,
  occurredOn: string,
): Promise<void> {
  await asUser(db, userId, (tx) =>
    tx.query(
      `insert into public.transactions (user_id, kind, amount, description, category_id, occurred_on)
       values ($1, $2, $3, 'Lançamento de teste', $4, $5)`,
      [userId, kind, amount, category, occurredOn],
    ),
  );
}

beforeAll(async () => {
  db = await createTestDatabase();
  alice = await createAuthUser(db);
  bob = await createAuthUser(db);
  const [row] = (await db.query<{ month: string }>("select private.current_app_month() as month"))
    .rows;
  currentMonth = toYearMonth(row?.month ?? "");
  previousMonth = addMonthsToYearMonth(currentMonth, -1);
  twoMonthsAgo = addMonthsToYearMonth(currentMonth, -2);
  nextMonth = addMonthsToYearMonth(currentMonth, 1);
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await db?.close();
});

describe("mês atual do banco", () => {
  it("é o mesmo mês de São Paulo calculado pela aplicação", () => {
    expect(currentMonth).toBe(yearMonthOf(todayInAppTimeZone()));
  });
});

describe("limites recorrentes", () => {
  it("define limite a partir do mês atual e de um mês futuro", async () => {
    const leisure = await categoryId(alice, "expense", "Lazer");
    await setBudget(alice, leisure, currentMonth, 40000);
    await setBudget(alice, leisure, nextMonth, 30000);
    expect(await effectiveLimit(alice, leisure, currentMonth)).toBe("40000");
    expect(await effectiveLimit(alice, leisure, nextMonth)).toBe("30000");
    expect(await effectiveLimit(alice, leisure, addMonthsToYearMonth(nextMonth, 5))).toBe("30000");
    expect(await effectiveLimit(alice, leisure, previousMonth)).toBe("nenhum");
  });

  it("ajusta o limite do mês atual (upsert) e permite remover o limite (amount nulo)", async () => {
    const health = await categoryId(alice, "expense", "Saúde");
    await setBudget(alice, health, currentMonth, 20000);
    await setBudget(alice, health, currentMonth, 25000);
    expect(await effectiveLimit(alice, health, currentMonth)).toBe("25000");
    await setBudget(alice, health, nextMonth, null);
    expect(await effectiveLimit(alice, health, nextMonth)).toBeNull();
  });

  it.each([
    ["valor zero", 0, /budgets_amount_check/],
    ["valor negativo", -1, /budgets_amount_check/],
  ])("recusa %s", async (_case, amount, error) => {
    const education = await categoryId(alice, "expense", "Educação");
    await expect(setBudget(alice, education, currentMonth, amount)).rejects.toThrow(error);
  });

  it("recusa mês fora do formato", async () => {
    const education = await categoryId(alice, "expense", "Educação");
    await expect(setBudget(alice, education, "2026-13", 100)).rejects.toThrow(
      /budgets_starts_month_check/,
    );
  });

  it("recusa limite em categoria de receita", async () => {
    const salary = await categoryId(alice, "income", "Salário");
    await expect(setBudget(alice, salary, currentMonth, 100)).rejects.toThrow(
      /budgets_category_fkey/,
    );
  });

  it("recusa limite em categoria de outro usuário", async () => {
    const bobFood = await categoryId(bob, "expense", "Alimentação");
    await expect(setBudget(alice, bobFood, currentMonth, 100)).rejects.toThrow(
      /budgets_category_fkey/,
    );
  });
});

describe("meses anteriores nunca mudam", () => {
  let food: string;

  beforeAll(async () => {
    food = await categoryId(alice, "expense", "Alimentação");
    await insertPastBudget(alice, food, twoMonthsAgo, 50000);
  });

  it("mudar o limite agora cria a linha do mês atual e preserva o limite antigo", async () => {
    await setBudget(alice, food, currentMonth, 60000);
    expect(await effectiveLimit(alice, food, twoMonthsAgo)).toBe("50000");
    expect(await effectiveLimit(alice, food, previousMonth)).toBe("50000");
    expect(await effectiveLimit(alice, food, currentMonth)).toBe("60000");
  });

  it("recusa criar limite que começa num mês anterior", async () => {
    await expect(setBudget(alice, food, previousMonth, 1000)).rejects.toThrow(
      /meses anteriores|mês atual/,
    );
  });

  it("recusa alterar a linha de um mês anterior", async () => {
    await expect(
      asUser(db, alice, (tx) =>
        tx.query("update public.budgets set amount = 1 where starts_month = $1", [twoMonthsAgo]),
      ),
    ).rejects.toThrow(/não podem ser alterados/);
  });

  it("recusa apagar a linha de um mês anterior", async () => {
    await expect(
      asUser(db, alice, (tx) =>
        tx.query("delete from public.budgets where starts_month = $1", [twoMonthsAgo]),
      ),
    ).rejects.toThrow(/não podem ser apagados/);
  });

  it("a regra vale até para o superusuário (sem atalho no banco)", async () => {
    await expect(
      db.query("update public.budgets set amount = 1 where starts_month = $1", [twoMonthsAgo]),
    ).rejects.toThrow(/não podem ser alterados/);
  });

  it("a linha do mês atual pode ser apagada (volta a valer a anterior)", async () => {
    await asUser(db, alice, (tx) =>
      tx.query("delete from public.budgets where category_id = $1 and starts_month = $2", [
        food,
        currentMonth,
      ]),
    );
    expect(await effectiveLimit(alice, food, currentMonth)).toBe("50000");
  });

  it("só o próprio valor é editável (mês e categoria não)", async () => {
    await expect(
      asUser(db, alice, (tx) => tx.query("update public.budgets set starts_month = '2099-01'")),
    ).rejects.toThrow(/permission denied/);
  });

  it("excluir a conta apaga também os limites de meses anteriores", async () => {
    const carol = await createAuthUser(db);
    await insertPastBudget(carol, await categoryId(carol, "expense", "Lazer"), twoMonthsAgo, 100);
    await db.query("delete from auth.users where id = $1", [carol]);
    const [row] = (
      await db.query<{ n: number }>(
        "select count(*)::int as n from public.budgets where user_id = $1",
        [carol],
      )
    ).rows;
    expect(row?.n).toBe(0);
  });
});

describe("isolamento (RLS)", () => {
  it("usuário vê só os próprios limites", async () => {
    await setBudget(bob, await categoryId(bob, "expense", "Lazer"), currentMonth, 9900);
    const owners = await queryAs<{ user_id: string }>(
      db,
      alice,
      "select distinct user_id from public.budgets",
    );
    expect(owners).toEqual([{ user_id: alice }]);
  });

  it("anônimo não lê limites nem totais", async () => {
    await expect(queryAs(db, null, "select * from public.budgets")).rejects.toThrow(
      /permission denied/,
    );
    await expect(queryAs(db, null, "select * from public.monthly_category_totals")).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("monthly_category_totals e resultado do mês", () => {
  const month = "2026-11";

  beforeAll(async () => {
    const salary = await categoryId(alice, "income", "Salário");
    const food = await categoryId(alice, "expense", "Alimentação");
    const housing = await categoryId(alice, "expense", "Moradia");
    await insertTransaction(alice, "income", salary, 250000, "2026-11-05");
    await insertTransaction(alice, "expense", housing, 100000, "2026-11-10");
    await insertTransaction(alice, "expense", food, 20000, "2026-11-01");
    await insertTransaction(alice, "expense", food, 15000, "2026-11-30");
    // Fora do mês e de outro usuário: não podem entrar na conta.
    await insertTransaction(alice, "expense", food, 7777, "2026-10-31");
    await insertTransaction(alice, "expense", food, 8888, "2026-12-01");
    await insertTransaction(
      bob,
      "income",
      await categoryId(bob, "income", "Salário"),
      999999,
      "2026-11-05",
    );
  });

  it("soma por tipo e categoria dentro do mês", async () => {
    const rows = await queryAs<{ kind: string; name: string; total: string; n: number }>(
      db,
      alice,
      `select m.kind, c.name, m.total::text as total, m.transaction_count as n
       from public.monthly_category_totals m join public.categories c on c.id = m.category_id
       where m.month = $1 order by m.kind, c.name`,
      [month],
    );
    expect(rows).toEqual([
      { kind: "expense", name: "Alimentação", total: "35000", n: 2 },
      { kind: "expense", name: "Moradia", total: "100000", n: 1 },
      { kind: "income", name: "Salário", total: "250000", n: 1 },
    ]);
  });

  it("resultado do mês = receitas registradas − despesas registradas (R$ 2.500 − R$ 1.350 = R$ 1.150)", async () => {
    const [row] = await queryAs<{ income: string; expense: string; result: string }>(
      db,
      alice,
      `select coalesce(sum(total) filter (where kind = 'income'), 0)::text as income,
              coalesce(sum(total) filter (where kind = 'expense'), 0)::text as expense,
              (coalesce(sum(total) filter (where kind = 'income'), 0)
               - coalesce(sum(total) filter (where kind = 'expense'), 0))::text as result
       from public.monthly_category_totals where month = $1`,
      [month],
    );
    expect(row).toEqual({ income: "250000", expense: "135000", result: "115000" });
  });

  it("a view respeita a RLS: o outro usuário não aparece", async () => {
    const owners = await queryAs<{ user_id: string }>(
      db,
      alice,
      "select distinct user_id from public.monthly_category_totals",
    );
    expect(owners).toEqual([{ user_id: alice }]);
  });

  it("a view é somente leitura", async () => {
    // Agregada, ela não é atualizável; e authenticated só tem SELECT (invariante de segurança).
    await expect(
      asUser(db, alice, (tx) => tx.query("delete from public.monthly_category_totals")),
    ).rejects.toThrow(/permission denied|cannot delete from view/);
    const [privileges] = (
      await db.query<{ insert: boolean; update: boolean; delete: boolean }>(
        `select has_table_privilege('authenticated', 'public.monthly_category_totals', 'INSERT') as insert,
                has_table_privilege('authenticated', 'public.monthly_category_totals', 'UPDATE') as update,
                has_table_privilege('authenticated', 'public.monthly_category_totals', 'DELETE') as delete`,
      )
    ).rows;
    expect(privileges).toEqual({ insert: false, update: false, delete: false });
  });
});
