import { expect, test } from "@playwright/test";

// Página de demonstração da etapa 4 (dados fictícios). Garante que a composição carrega sem
// erros, que a troca de tema persiste e que a busca da tabela de movimentações funciona.

test.describe("demonstração da identidade visual", () => {
  test("carrega todas as seções sem erros no console", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/identidade-visual");

    for (const name of ["Painel", "Movimentações", "Planejamento", "Formulário", "Fundamentos"]) {
      await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    }
    await expect(
      page.getByText("Todos os valores, nomes e instituições são fictícios"),
    ).toBeVisible();
    // Os gráficos só existem no navegador: espera o SVG do Recharts aparecer.
    await expect(page.locator(".recharts-surface").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a troca de tema aplica a classe e persiste após recarregar", async ({ page }) => {
    await page.goto("/identidade-visual");
    const html = page.locator("html");
    const themeOption = (name: string) =>
      page.getByRole("radiogroup", { name: "Tema" }).getByRole("radio", { name, exact: true });

    await themeOption("Tema escuro").click();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(themeOption("Tema escuro")).toBeChecked();

    await themeOption("Tema claro").click();
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test("a busca filtra as movimentações, ignorando acentos", async ({ page }) => {
    await page.goto("/identidade-visual");
    await expect(page.getByText("13 movimentações")).toBeVisible();

    const search = page.getByPlaceholder("Buscar por descrição ou categoria");
    await search.fill("farmacia");
    await expect(page.getByText("1 movimentação", { exact: true })).toBeVisible();

    await search.fill("nada parecido com isto");
    await expect(page.getByText("Nenhuma movimentação encontrada")).toBeVisible();
  });
});
