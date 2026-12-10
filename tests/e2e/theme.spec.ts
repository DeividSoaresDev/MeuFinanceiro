// Tema claro/escuro (identidade visual aprovada): a escolha aplica a classe e persiste.
// Migrado da antiga página de demonstração para uma tela real (/entrar).
import { expect, test } from "@playwright/test";

test("a troca de tema aplica a classe e persiste após recarregar", async ({ page }) => {
  await page.goto("/entrar");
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
