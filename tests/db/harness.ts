// Banco de testes: PostgreSQL em WASM (PGlite) com um stub do ambiente Supabase e TODAS as
// migrações de supabase/migrations aplicadas em ordem. Roda dentro do `npm test`, sem Docker,
// sem rede e sem tocar no projeto Supabase remoto.
//
// As consultas como usuário rodam com `SET LOCAL ROLE authenticated` (ou anon) e as claims do JWT
// em `request.jwt.claims`, exatamente como o PostgREST faz no Supabase; assim a RLS é avaliada
// de verdade. Limitações: tests/db/README.md.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PGlite, type Transaction } from "@electric-sql/pglite";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(here, "../../supabase/migrations");

/** Tempo máximo para criar o banco e aplicar as migrações (WASM é mais lento que o nativo). */
export const DB_SETUP_TIMEOUT_MS = 60_000;

export type Db = PGlite;
export type Tx = Transaction;

/** Arquivos de migração em ordem de aplicação (o prefixo de data/hora ordena). */
export function migrationFiles(): string[] {
  if (!existsSync(migrationsDir)) return [];
  return readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

/** Cria um banco novo, com o stub do Supabase e as migrações aplicadas. */
export async function createTestDatabase(): Promise<Db> {
  const db = await PGlite.create();
  await db.exec(readFileSync(path.join(here, "supabase-stub.sql"), "utf8"));
  for (const file of migrationFiles()) {
    try {
      await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
    } catch (error) {
      throw new Error(`Falha ao aplicar a migração ${file}: ${(error as Error).message}`);
    }
  }
  return db;
}

/**
 * Cria um usuário em auth.users, como o Supabase Auth faz no cadastro (o papel do serviço de
 * autenticação ignora a RLS). Dispara os triggers de cadastro das migrações.
 */
export async function createAuthUser(
  db: Db,
  options: { email?: string; metadata?: Record<string, unknown> } = {},
): Promise<string> {
  const email = options.email ?? `usuario-${crypto.randomUUID()}@exemplo.test`;
  const result = await db.query<{ id: string }>(
    "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
    [email, JSON.stringify(options.metadata ?? {})],
  );
  const row = result.rows[0];
  if (!row) throw new Error("auth.users não retornou o id");
  return row.id;
}

/**
 * Executa `fn` numa transação com o papel e as claims de uma requisição da API do Supabase:
 * `userId` = usuário autenticado; `null` = visitante anônimo (chave publicável, sem sessão).
 * A transação é confirmada se `fn` terminar sem erro e desfeita se lançar.
 */
export async function asUser<T>(
  db: Db,
  userId: string | null,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  const role = userId ? "authenticated" : "anon";
  const claims = userId ? { sub: userId, role } : { role };
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    return fn(tx);
  });
}

/** Atalho para consultas de leitura como um usuário (ou anônimo). */
export async function queryAs<R>(
  db: Db,
  userId: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<R[]> {
  return asUser(db, userId, async (tx) => (await tx.query<R>(sql, params)).rows);
}
