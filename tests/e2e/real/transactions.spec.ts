// Fluxos críticos pela interface, contra o Supabase real (sessão do usuário A, desktop e celular):
// lançar, buscar, editar e excluir; criar e arquivar categoria; sincronização entre dois
// "dispositivos" (dois navegadores independentes); isolamento visto pela interface.
// Dados fictícios, com marcador único por teste.
import { expect, test, type Page } from "@playwright/test";

import { storageStateFor, uniqueToken } from "./support";

async function launchExpense(page: Page, amount: string, description: string) {
  await page.goto("/movimentacoes/nova");
  const form = page.getByRole("form", { name: "Lançar movimentação" });
  await form.getByRole("radio", { name: "Despesa" }).click();
  await form.getByLabel("Valor").fill(amount);
  await form.getByRole("radiogroup", { name: "Categoria" }).getByRole("radio").first().click();
  await form.getByRole("button", { name: "Hoje" }).click();
  await form.getByLabel("Descrição").fill(description);
  await form.getByRole("button", { name: "Salvar despesa" }).click();
  await expect(form.getByText(/registrada\./)).toBeVisible();
}

async function search(page: Page, text: string) {
  await page.goto("/movimentacoes");
  await page.getByRole("searchbox", { name: "Buscar na descrição ou categoria" }).fill(text);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page).toHaveURL(/busca=/);
}

test("lançar, buscar, editar e excluir uma despesa", async ({ page }) => {
  const marker = uniqueToken("mercado");
  await launchExpense(page, "12,34", marker);

  await search(page, marker);
  const row = page.getByRole("link", { name: new RegExp(marker) });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("12,34");

  await row.click();
  // A primeira visita à rota compila a página no `next dev`: mais tempo que o padrão de 5 s.
  await expect(page).toHaveURL(/\/movimentacoes\/[0-9a-f-]{36}$/, { timeout: 20_000 });
  const form = page.getByRole("form", { name: "Editar movimentação" });
  await form.getByLabel("Valor").fill("56,78");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/movimentacoes(\?.*)?$/);

  await search(page, marker);
  await expect(page.getByRole("link", { name: new RegExp(marker) })).toContainText("56,78");

  await page.getByRole("link", { name: new RegExp(marker) }).click();
  await page.getByRole("button", { name: "Excluir movimentação" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Excluir esta movimentação?" });
  await dialog.getByRole("button", { name: "Excluir" }).click();
  await expect(page).toHaveURL(/\/movimentacoes(\?.*)?$/);

  await search(page, marker);
  await expect(page.getByRole("link", { name: new RegExp(marker) })).toHaveCount(0);
});

test("criar e arquivar uma categoria de despesa", async ({ page }) => {
  const name = uniqueToken("Cat");
  await page.goto("/categorias");
  await page
    .getByRole("region", { name: /Categorias de despesa/ })
    .getByRole("button", { name: "Nova categoria" })
    .click();
  const form = page.getByRole("form", { name: "Nova categoria de despesa" });
  await form.getByLabel("Nome").fill(name);
  await form.getByRole("button", { name: "Criar categoria" }).click();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: `Arquivar ${name}` }).click();
  await expect(page.getByRole("button", { name: `Arquivar ${name}` })).toHaveCount(0);

  // Arquivada não aparece para novos lançamentos.
  await page.goto("/movimentacoes/nova");
  await expect(page.getByRole("radio", { name })).toHaveCount(0);
});

test("o lançamento feito num dispositivo aparece no outro", async ({ browser }) => {
  const marker = uniqueToken("sincronia");
  const phone = await browser.newContext({ storageState: storageStateFor("a") });
  const computer = await browser.newContext({ storageState: storageStateFor("a") });
  try {
    await launchExpense(await phone.newPage(), "9,99", marker);
    const page = await computer.newPage();
    await search(page, marker);
    await expect(page.getByRole("link", { name: new RegExp(marker) })).toHaveCount(1);
  } finally {
    await phone.close();
    await computer.close();
  }
});

test("outro usuário não vê nem abre a movimentação pela interface", async ({ page, browser }) => {
  const marker = uniqueToken("privado");
  await launchExpense(page, "7,00", marker);
  await search(page, marker);
  await page.getByRole("link", { name: new RegExp(marker) }).click();
  // Esperar a navegação terminar: sem isso, page.url() ainda é o da lista.
  await expect(page).toHaveURL(/\/movimentacoes\/[0-9a-f-]{36}$/, { timeout: 20_000 });
  await expect(page.getByRole("form", { name: "Editar movimentação" })).toBeVisible();
  const privateUrl = page.url();

  const other = await browser.newContext({ storageState: storageStateFor("b") });
  try {
    const bPage = await other.newPage();
    await search(bPage, marker);
    await expect(bPage.getByRole("link", { name: new RegExp(marker) })).toHaveCount(0);
    // A página é transmitida em partes (Cache Components): o status HTTP já saiu 200 quando a
    // leitura descobre que o registro não é de B. O que importa é o conteúdo: a mesma tela de
    // "não encontrada" de um id inexistente, sem formulário nem dados de A.
    await bPage.goto(privateUrl);
    await expect(
      bPage.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible({ timeout: 20_000 }); // a 1ª exibição compila a página de 404 no `next dev`
    await expect(bPage.getByRole("form", { name: "Editar movimentação" })).toHaveCount(0);
    await expect(bPage.getByText(marker)).toHaveCount(0);
  } finally {
    await other.close();
  }
});
