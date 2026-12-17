// Abertura em vídeo (src/shared/ui/intro-video.tsx): só em /, /entrar e /cadastro, uma vez por
// aba, e nunca com "reduzir movimento". O vídeo fica "carregando" (requisição retida) para o
// teste controlar o fim pela própria abertura, sem depender do codec do navegador de teste.
import { expect, test, type Page } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "no-preference" } });

async function holdVideo(page: Page) {
  await page.route("**/intro/*.mp4", () => new Promise<void>(() => {}));
}

const intro = (page: Page) => page.getByRole("dialog", { name: "Abertura do MeuFinanceiro" });
const skip = (page: Page) => page.getByRole("button", { name: "Pular introdução" });

test("a abertura cobre entrar, pula pelo botão e não volta na mesma aba", async ({ page }) => {
  await holdVideo(page);
  await page.goto("/entrar");
  await expect(intro(page)).toBeVisible();
  await expect(skip(page)).toBeFocused();

  await skip(page).click();
  await expect(intro(page)).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  await expect(intro(page)).toHaveCount(0);
});

test("Esc pula a abertura", async ({ page }) => {
  await holdVideo(page);
  await page.goto("/cadastro");
  await expect(intro(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(intro(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/cadastro$/);
});

test("aberta na página inicial, termina em entrar", async ({ page }) => {
  await holdVideo(page);
  await page.goto("/");
  await expect(intro(page)).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
  await skip(page).click();
  await expect(intro(page)).toHaveCount(0);
});

test("sem vídeo em 4 s, a abertura se encerra sozinha", async ({ page }) => {
  await holdVideo(page);
  await page.goto("/entrar");
  await expect(intro(page)).toBeVisible();
  await expect(intro(page)).toHaveCount(0, { timeout: 10_000 });
});

test("não aparece em outras rotas", async ({ page }) => {
  await page.goto("/recuperar-senha");
  await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  await expect(intro(page)).toHaveCount(0);
});

test.describe("com reduzir movimento", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("vai direto para a tela", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.locator("html")).not.toHaveAttribute("data-intro");
    await expect(intro(page)).toHaveCount(0);
  });
});
