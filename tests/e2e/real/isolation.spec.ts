// Isolamento REAL entre usuários: PostgREST + Auth + RLS do projeto de desenvolvimento, com o
// mesmo tipo de acesso do app (chave publicável + sessão do usuário). Complementa tests/db
// (PGlite), que não tem PostgREST nem Auth de verdade.
import { expect, test } from "@playwright/test";

import { anonClient, readCredentials, uniqueToken, userClient } from "./support";

// Só API: roda uma vez, no projeto "desktop" (o "mobile" ignora este arquivo).
const MONTH_FROM = "2026-01-01";
const MONTH_TO = "2026-01-31";

async function firstCategory(
  client: Awaited<ReturnType<typeof userClient>>,
  kind: "income" | "expense",
) {
  const { data, error } = await client
    .from("categories")
    .select("id")
    .eq("kind", kind)
    .is("archived_at", null)
    .order("sort_order")
    .limit(1)
    .single();
  if (error) throw new Error(`categoria inicial ausente (${error.code})`);
  return data.id;
}

test("cada usuário vê, altera e apaga só os próprios dados", async () => {
  const users = readCredentials();
  const a = await userClient("a");
  const b = await userClient("b");
  const marker = uniqueToken("isolamento");

  // B registra uma despesa fictícia.
  const bCategory = await firstCategory(b, "expense");
  const { data: bRow, error: insertError } = await b
    .from("transactions")
    .insert({
      user_id: users.b.id,
      kind: "expense",
      amount: 4321,
      category_id: bCategory,
      occurred_on: "2026-01-15",
      description: marker,
    })
    .select("id")
    .single();
  expect(insertError).toBeNull();
  const bId = bRow!.id;

  // A não lê nada de B: tabela, busca, totais, view, categorias, perfil, histórico.
  const { data: aRows } = await a.from("transactions").select("id").eq("id", bId);
  expect(aRows).toEqual([]);
  const { data: aSearch } = await a.rpc("filtered_transactions", {
    p_from: MONTH_FROM,
    p_to: MONTH_TO,
    p_search: marker,
  });
  expect(aSearch).toEqual([]);
  const { data: aTotals } = await a.rpc("transaction_totals", {
    p_from: MONTH_FROM,
    p_to: MONTH_TO,
  });
  expect(aTotals).toEqual([]);
  const { data: aView } = await a
    .from("monthly_category_totals")
    .select("user_id")
    .neq("user_id", users.a.id);
  expect(aView).toEqual([]);
  for (const table of ["categories", "audit_log", "budgets"] as const) {
    const { data } = await a.from(table).select("user_id").eq("user_id", users.b.id);
    expect(data, table).toEqual([]);
  }
  const { data: bProfile } = await a.from("profiles").select("id").eq("id", users.b.id);
  expect(bProfile).toEqual([]);

  // A não altera nem apaga a linha de B (0 linhas afetadas; a linha continua igual).
  const { data: updated } = await a
    .from("transactions")
    .update({ amount: 1 })
    .eq("id", bId)
    .select("id");
  expect(updated).toEqual([]);
  const { data: deleted } = await a.from("transactions").delete().eq("id", bId).select("id");
  expect(deleted).toEqual([]);
  const { data: still } = await b.from("transactions").select("amount").eq("id", bId).single();
  expect(still?.amount).toBe(4321);

  // A não grava em nome de B nem usa a categoria de B.
  const { error: asOther } = await a.from("transactions").insert({
    user_id: users.b.id,
    kind: "expense",
    amount: 100,
    category_id: bCategory,
    occurred_on: "2026-01-15",
  });
  expect(asOther?.code).toBe("42501");
  const { error: foreignCategory } = await a.from("transactions").insert({
    user_id: users.a.id,
    kind: "expense",
    amount: 100,
    category_id: bCategory,
    occurred_on: "2026-01-15",
  });
  expect(foreignCategory?.code).toBe("23503");

  // Limpeza do dado fictício (o teardown apaga os usuários de qualquer forma).
  await b.from("transactions").delete().eq("id", bId);
});

test("visitante (chave publicável, sem sessão) não lê nem grava nada", async () => {
  const anon = anonClient();
  const reads = {
    transactions: anon.from("transactions").select("id").limit(1),
    categories: anon.from("categories").select("id").limit(1),
    profiles: anon.from("profiles").select("id").limit(1),
    audit_log: anon.from("audit_log").select("id").limit(1),
    budgets: anon.from("budgets").select("id").limit(1),
    monthly_category_totals: anon.from("monthly_category_totals").select("month").limit(1),
  };
  for (const [name, query] of Object.entries(reads)) {
    const { data, error } = await query;
    // Sem GRANT para anon: o PostgREST recusa (42501). Nunca devolve linhas.
    expect(data ?? [], name).toEqual([]);
    expect(error?.code, name).toBe("42501");
  }
  const { error: insertError } = await anon
    .from("categories")
    .insert({ user_id: readCredentials().a.id, kind: "expense", name: "Intrusa", icon: "other" });
  expect(insertError?.code).toBe("42501");
  const { error: rpcError } = await anon.rpc("transaction_totals", {
    p_from: MONTH_FROM,
    p_to: MONTH_TO,
  });
  expect(rpcError?.code).toBe("42501");
});

test("o schema private não é exposto pela API", async () => {
  const a = await userClient("a");
  const { error } = await a.schema("private" as "public").rpc("guard_row_metadata" as never);
  expect(error).not.toBeNull();
});
