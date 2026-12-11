import { expect, test } from "@playwright/test";

test("respostas trazem os cabeçalhos de segurança", async ({ request }) => {
  const response = await request.get("/entrar");
  const headers = response.headers();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("a página inicial carrega em português", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("MeuFinanceiro");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1, name: "MeuFinanceiro" })).toBeVisible();
});
