// Confere o próprio ambiente de testes: se o stub não se comportar como o Supabase nos pontos
// de que a RLS depende, todos os outros testes de banco perdem o valor.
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

beforeAll(async () => {
  db = await createTestDatabase();
}, DB_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await db?.close();
});

describe("ambiente de testes do banco (stub do Supabase)", () => {
  it("auth.uid() e auth.role() refletem as claims da requisição", async () => {
    const userId = await createAuthUser(db);
    const [row] = await queryAs<{ uid: string; role: string; current_user: string }>(
      db,
      userId,
      "select auth.uid() as uid, auth.role() as role, current_user",
    );
    expect(row).toEqual({ uid: userId, role: "authenticated", current_user: "authenticated" });
  });

  it("visitante anônimo roda como anon e sem auth.uid()", async () => {
    const [row] = await queryAs<{ uid: string | null; current_user: string }>(
      db,
      null,
      "select auth.uid() as uid, current_user",
    );
    expect(row).toEqual({ uid: null, current_user: "anon" });
  });

  it("as claims valem só dentro da transação", async () => {
    const userId = await createAuthUser(db);
    await asUser(db, userId, async () => undefined);
    const after = await db.query<{ uid: string | null; current_user: string }>(
      "select auth.uid() as uid, current_user",
    );
    expect(after.rows[0]).toEqual({ uid: null, current_user: "postgres" });
  });

  it("erro dentro de asUser desfaz a transação", async () => {
    await expect(
      asUser(db, null, async (tx) => {
        await tx.query("select 1/0");
      }),
    ).rejects.toThrow(/division by zero/);
  });
});
