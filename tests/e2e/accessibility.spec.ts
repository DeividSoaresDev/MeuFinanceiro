// Acessibilidade das telas públicas (sem banco), nos temas claro e escuro: regras WCAG A/AA do
// axe-core e navegação por teclado. As telas logadas são verificadas em tests/e2e/real.
import { expect, test } from "@playwright/test";

import { collectPageErrors, expectNoA11yViolations } from "./quality";

const PUBLIC_PAGES = [
  { path: "/", heading: "MeuFinanceiro" },
  { path: "/entrar", heading: "Entrar" },
  { path: "/cadastro", heading: "Criar conta" },
  { path: "/recuperar-senha", heading: "Recuperar senha" },
  // A 404 só aparece com sessão (o proxy manda visitantes para /entrar): ver tests/e2e/real.
] as const;

for (const colorScheme of ["light", "dark"] as const) {
  test(`telas públicas sem violações WCAG A/AA (tema ${colorScheme === "light" ? "claro" : "escuro"})`, async ({
    page,
  }) => {
    // O tema padrão é "sistema": segue a preferência emulada.
    await page.emulateMedia({ colorScheme });
    const errors = collectPageErrors(page);
    for (const { path, heading } of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectNoA11yViolations(page, `${path} (${colorScheme})`);
    }
    expect(errors).toEqual([]);
  });
}

test("login inteiro pelo teclado, com foco visível e erros anunciados", async ({ page }) => {
  await page.goto("/entrar");
  const email = page.getByLabel("E-mail");
  // Tab a partir do início chega ao campo de e-mail sem passar por armadilhas de foco.
  for (let i = 0; i < 15 && !(await email.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(email).toBeFocused();
  // O foco é visível (anel de foco: outline ou box-shadow).
  const focusRing = await email.evaluate((el) => {
    const style = getComputedStyle(el);
    return style.outlineStyle !== "none" || style.boxShadow !== "none";
  });
  expect(focusRing).toBe(true);

  // Enviar vazio pelo teclado: os erros ficam ligados aos campos e o foco vai ao primeiro inválido.
  await page.keyboard.press("Enter");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(/.+/);
  await expect(email).toBeFocused();
});

test("link de pular para o conteúdo, se o cabeçalho vem antes do principal", async ({ page }) => {
  await page.goto("/entrar");
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  // O primeiro item focável deve ser o atalho para o conteúdo ou já um item do conteúdo.
  const name = (await focused.textContent())?.trim() ?? "";
  const insideMain = await focused.evaluate((el) => !!el.closest("main"));
  expect(insideMain || /conteúdo/i.test(name), `primeiro foco: "${name}"`).toBe(true);
});
