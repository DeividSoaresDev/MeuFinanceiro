// Navegação e layout da área logada (usuário A, desktop e celular): toda tela abre pelo menu e
// cabe na largura da tela, sem rolagem horizontal. O e-mail de teste é longo de propósito
// (e2e-usuario-a@meufinanceiro.test): já estourou o cabeçalho no celular, o que deslocava a
// área visível e fazia o toque cair na linha errada.
import { expect, test, type Page } from "@playwright/test";

import { todayInAppTimeZone, yearMonthOf } from "../../../src/shared/lib/dates";
import { collectPageErrors, expectNoA11yViolations } from "../quality";

import { expectNoHorizontalOverflow, readCredentials, uniqueToken, userClient } from "./support";

const PAGES = [
  { path: "/painel", heading: "Painel" },
  { path: "/movimentacoes", heading: "Movimentações" },
  { path: "/movimentacoes/nova", heading: "Lançar" },
  { path: "/planejamento", heading: "Planejamento" },
  { path: "/historico", heading: "Histórico" },
  { path: "/categorias", heading: "Categorias" },
] as const;

test("as telas da área logada cabem na largura, sem rolagem horizontal", async ({ page }) => {
  // Uma categoria com o nome no tamanho máximo (40): aparece nos <select> dos filtros, que
  // crescem até a opção mais longa. Criada pela API com a sessão de A (mesma RLS do app).
  const a = await userClient("a");
  const longName = `Nome comprido ${uniqueToken("c")}`.padEnd(40, "o").slice(0, 40);
  const { data: created, error } = await a
    .from("categories")
    .insert({ user_id: readCredentials().a.id, kind: "expense", name: longName, icon: "other" })
    .select("id")
    .single();
  expect(error).toBeNull();
  try {
    await checkAllPages(page);
  } finally {
    if (created) await a.from("categories").delete().eq("id", created.id);
  }
});

async function checkAllPages(page: Page) {
  const original = page.viewportSize();
  // A largura do projeto (desktop ou Pixel 7) e a de um celular estreito comum.
  const widths = [...new Set([original?.width ?? 1280, 360])];
  for (const width of widths) {
    await page.setViewportSize({ width, height: original?.height ?? 800 });
    for (const { path, heading } of PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({
        timeout: 20_000, // a 1ª visita compila a página no `next dev`
      });
      await expectNoHorizontalOverflow(page, `${path} em ${width}px`);
      if (path === "/movimentacoes") {
        // Os filtros (com campos de data, que têm largura mínima própria) também precisam caber.
        await openFilters(page);
        await expectNoHorizontalOverflow(page, `${path} com filtros em ${width}px`);
      }
    }
  }
}

/** Abre o painel de filtros da lista (com filtros na URL ele já pode vir aberto). */
async function openFilters(page: Page) {
  const toggle = page.getByRole("button", { name: "Filtros", exact: true });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(page.getByLabel("De", { exact: true })).toBeVisible();
}

test("telas logadas, com dados, sem violações WCAG A/AA nos dois temas e sem erros", async ({
  page,
}) => {
  test.setTimeout(180_000); // 9 telas/estados × 2 temas, cada um com uma análise completa do axe
  // Dados fictícios do mês atual pela API (sessão de A): gráficos, listas, limite em alerta.
  const a = await userClient("a");
  const userId = readCredentials().a.id;
  const month = yearMonthOf(todayInAppTimeZone());
  const category = await a
    .from("categories")
    .insert({ user_id: userId, kind: "expense", name: uniqueToken("A11y"), icon: "other" })
    .select("id")
    .single();
  expect(category.error).toBeNull();
  const categoryId = category.data!.id;
  const income = await a
    .from("categories")
    .select("id")
    .eq("kind", "income")
    .is("archived_at", null)
    .limit(1)
    .single();
  const today = todayInAppTimeZone();
  const marker = uniqueToken("a11y");
  const inserted = await a
    .from("transactions")
    .insert([
      {
        user_id: userId,
        kind: "income",
        amount: 300000,
        category_id: income.data!.id,
        occurred_on: today,
        description: `${marker} receita`,
      },
      {
        user_id: userId,
        kind: "expense",
        amount: 45000,
        category_id: categoryId,
        occurred_on: today,
        description: `${marker} despesa`,
      },
    ])
    .select("id");
  expect(inserted.error).toBeNull();
  const budget = await a
    .from("budgets")
    .insert({ user_id: userId, category_id: categoryId, starts_month: month, amount: 50000 });
  expect(budget.error).toBeNull(); // 90% usado: aparece o aviso de perto do limite

  const errors = collectPageErrors(page);
  try {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      for (const { path, heading } of PAGES) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({
          timeout: 20_000,
        });
        await page.waitForLoadState("networkidle"); // gráficos só no cliente
        await expectNoA11yViolations(page, `${path} (${colorScheme})`);
      }
      // Estados que só aparecem com interação ou endereço próprio.
      await page.goto(`/movimentacoes?busca=${marker}`);
      await openFilters(page);
      await expectNoA11yViolations(page, `/movimentacoes com filtros (${colorScheme})`);
      await page.getByRole("link", { name: new RegExp(`${marker} despesa`) }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: "Editar movimentação" }),
      ).toBeVisible({
        timeout: 20_000,
      });
      await expectNoA11yViolations(page, `editar movimentação (${colorScheme})`);
      await page.getByRole("button", { name: "Excluir movimentação" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await expectNoA11yViolations(page, `diálogo de exclusão (${colorScheme})`);
      await page.keyboard.press("Escape"); // fecha sem excluir
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
      await page.goto("/rota-que-nao-existe");
      await expect(
        page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
      ).toBeVisible({
        timeout: 20_000,
      });
      await expectNoA11yViolations(page, `404 (${colorScheme})`);
    }
    // A 404 registra no console o próprio status 404: é o esperado, não um erro do app.
    expect(errors.filter((e) => !/status of 404/.test(e))).toEqual([]);
  } finally {
    await a
      .from("transactions")
      .delete()
      .in(
        "id",
        (inserted.data ?? []).map((r) => r.id),
      );
    await a.from("budgets").delete().eq("category_id", categoryId);
    await a.from("categories").delete().eq("id", categoryId);
  }
});

test("teclado: o primeiro Tab oferece pular para o conteúdo", async ({ page, isMobile }) => {
  test.skip(isMobile, "atalho de teclado físico");
  await page.goto("/painel");
  await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible({
    timeout: 20_000,
  });
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible(); // aparece ao receber foco
  await page.keyboard.press("Enter");
  await expect(page.locator("main#conteudo")).toBeFocused();
});

test("o menu leva a cada tela e marca a atual", async ({ page }) => {
  await page.goto("/painel");
  // Lateral no computador, inferior no celular: a outra fica oculta (fora da árvore acessível).
  const nav = page.getByRole("navigation", { name: "Principal" });
  for (const name of ["Movimentações", "Planejamento", "Histórico", "Painel"]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 20_000 });
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});
