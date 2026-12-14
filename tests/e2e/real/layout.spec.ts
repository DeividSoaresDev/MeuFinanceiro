// Navegação e layout da área logada (usuário A, desktop e celular): toda tela abre pelo menu e
// cabe na largura da tela, sem rolagem horizontal. O e-mail de teste é longo de propósito
// (e2e-usuario-a@meufinanceiro.test): já estourou o cabeçalho no celular, o que deslocava a
// área visível e fazia o toque cair na linha errada.
import { expect, test, type Page } from "@playwright/test";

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
        await page.getByRole("button", { name: "Filtros" }).click();
        await expect(page.getByLabel("De", { exact: true })).toBeVisible();
        await expectNoHorizontalOverflow(page, `${path} com filtros em ${width}px`);
      }
    }
  }
}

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
