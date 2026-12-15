// Painel, planejamento (limites) e histórico contra o Supabase real (usuário A, desktop e celular).
// Os lançamentos de apoio entram pela API com a sessão do próprio usuário (mesma RLS do app);
// as telas são verificadas pela interface. Cada projeto (desktop/celular) usa meses e categorias
// próprios, para os dois não se somarem, e apaga o que criou. Valores fictícios.
import { expect, test, type TestInfo } from "@playwright/test";

import {
  formatYearMonth,
  todayInAppTimeZone,
  toYearMonth,
  yearMonthOf,
} from "../../../src/shared/lib/dates";

import { expectNoHorizontalOverflow, readCredentials, uniqueToken, userClient } from "./support";

type Client = Awaited<ReturnType<typeof userClient>>;

/** Mês passado exclusivo de cada projeto (nenhum outro teste usa esses meses). */
function isolatedMonth(info: TestInfo) {
  return toYearMonth(info.project.name === "mobile" ? "2025-06" : "2025-03");
}

async function firstCategory(client: Client, kind: "income" | "expense") {
  const { data, error } = await client
    .from("categories")
    .select("id, name")
    .eq("kind", kind)
    .is("archived_at", null)
    .order("sort_order")
    .limit(1)
    .single();
  if (error) throw new Error(`categoria inicial ausente (${error.code})`);
  return data;
}

async function addTransaction(
  client: Client,
  values: { kind: "income" | "expense"; amount: number; categoryId: string; on: string },
  description: string,
): Promise<string> {
  const { data, error } = await client
    .from("transactions")
    .insert({
      user_id: readCredentials().a.id,
      kind: values.kind,
      amount: values.amount,
      category_id: values.categoryId,
      occurred_on: values.on,
      description,
    })
    .select("id")
    .single();
  if (error) throw new Error(`lançamento de apoio falhou (${error.code})`);
  return data.id;
}

test("painel e histórico mostram só o que foi registrado no mês", async ({ page }, info) => {
  const a = await userClient("a");
  const month = isolatedMonth(info);
  const marker = uniqueToken("painel");
  const income = await firstCategory(a, "income");
  const expense = await firstCategory(a, "expense");
  const ids = [
    await addTransaction(
      a,
      { kind: "income", amount: 200000, categoryId: income.id, on: `${month}-05` },
      marker,
    ),
    await addTransaction(
      a,
      { kind: "expense", amount: 75000, categoryId: expense.id, on: `${month}-10` },
      marker,
    ),
  ];

  try {
    // Painel do mês: receitas 2.000,00 − despesas 750,00 = resultado 1.250,00.
    await page.goto(`/painel?mes=${month}`);
    await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();
    const result = page.getByRole("region", { name: "Resultado do mês" });
    await expect(result).toContainText("1.250,00");
    await expect(result).toContainText("2.000,00");
    await expect(result).toContainText("750,00");
    // O mês anterior está vazio: não há base de comparação (nada é inventado).
    await expect(result).toContainText("Sem base de comparação");

    const spending = page.getByRole("region", { name: "Gastos por categoria" });
    await expect(spending.getByRole("link", { name: new RegExp(expense.name) })).toContainText(
      "100%",
    );

    // Os dados do gráfico também existem em tabela.
    const chart = page.getByRole("region", { name: "Receitas × despesas" });
    // O desenho (Recharts) chega sob demanda, depois da página: precisa aparecer.
    await expect(chart.locator("svg.recharts-surface").first()).toBeVisible({ timeout: 20_000 });
    await expect(chart.locator("table")).toContainText(formatYearMonth(month, "long", true));

    // Histórico: o mês aparece na tabela mês a mês e na comparação.
    await page.goto(`/historico?ate=${month}&meses=3&a=${month}`);
    const monthly = page.getByRole("region", { name: "Mês a mês" });
    const row = monthly.getByRole("row", { name: new RegExp(formatYearMonth(month, "shortYear")) });
    await expect(row).toContainText("2.000,00");
    await expect(row).toContainText("750,00");
    await expect(row).toContainText("1.250,00");
    const comparison = page.getByRole("region", { name: "Comparar meses" });
    await expect(comparison.getByRole("row", { name: /Resultado/ })).toContainText("1.250,00");
    // Com dados, as duas tabelas largas aparecem: devem rolar dentro do quadro, não a página.
    await expectNoHorizontalOverflow(page, "/historico com dados");
  } finally {
    await a.from("transactions").delete().in("id", ids);
  }
});

test("limite de categoria: definir, aviso de 80%, ultrapassado e remover", async ({ page }) => {
  const a = await userClient("a");
  const name = uniqueToken("Limite");
  const today = todayInAppTimeZone();
  const { data: category, error } = await a
    .from("categories")
    .insert({
      user_id: readCredentials().a.id,
      kind: "expense",
      name,
      icon: "other",
      sort_order: 9000,
    })
    .select("id")
    .single();
  if (error) throw new Error(`categoria de apoio falhou (${error.code})`);
  const ids = [
    await addTransaction(
      a,
      { kind: "expense", amount: 8500, categoryId: category.id, on: today },
      name,
    ),
  ];

  try {
    await page.goto("/planejamento");
    const card = page.getByRole("article", { name });
    await expect(card).toContainText("Sem limite");

    await card.getByRole("button", { name: `Definir limite de ${name}` }).click();
    const form = card.getByRole("form", { name: `Limite mensal de ${name}` });
    await form.getByLabel("Limite mensal", { exact: true }).fill("100,00");
    await form.getByRole("button", { name: "Salvar limite" }).click();
    await expect(card.getByRole("status")).toContainText(`Limite de ${name}`);

    // R$ 85 de R$ 100: perto do limite, com texto (não só cor).
    await expect(card).toContainText("Perto do limite: 85% usado");
    await expect(card).toContainText("15,00");

    // Mais R$ 20: ultrapassado em R$ 5.
    ids.push(
      await addTransaction(
        a,
        { kind: "expense", amount: 2000, categoryId: category.id, on: today },
        name,
      ),
    );
    await page.reload();
    await expect(card).toContainText("Limite ultrapassado: 105% usado");
    await expect(card).toContainText("Passou");
    await expect(card).toContainText("5,00");

    // O histórico do limite registra o mês em que passou a valer.
    await card.getByText("Histórico do limite").click();
    await expect(card).toContainText(
      `A partir de ${formatYearMonth(yearMonthOf(today))}: R$ 100,00 por mês`,
    );

    // Remover: volta a "sem limite".
    await card.getByRole("button", { name: `Alterar limite de ${name}` }).click();
    await card.getByRole("button", { name: "Remover limite" }).click();
    await expect(card.getByRole("status")).toContainText("ficou sem limite");
    await expect(card).toContainText("Sem limite");
  } finally {
    await a.from("transactions").delete().in("id", ids);
    await a.from("budgets").delete().eq("category_id", category.id);
    await a.from("categories").delete().eq("id", category.id);
  }
});

test("o banco recusa criar limite num mês anterior", async () => {
  const a = await userClient("a");
  const category = await firstCategory(a, "expense");
  const { error } = await a.from("budgets").insert({
    user_id: readCredentials().a.id,
    category_id: category.id,
    starts_month: "2025-01",
    amount: 1000,
  });
  expect(error?.code).toBe("23514"); // check_violation de private.guard_budget_history
});
