// Telas e redirecionamentos de autenticação que NÃO dependem do projeto Supabase: proteção de
// rotas pelo proxy, validação dos formulários no navegador e tratamento de links inválidos.
// Os fluxos completos (cadastro, confirmação, login, troca de senha) e o isolamento entre
// usuários (tests/e2e/rls) exigem o projeto remoto e só serão escritos/rodados com aprovação.
import { expect, test } from "@playwright/test";

test.describe("proteção de rotas", () => {
  test("visitante em rota protegida vai para /entrar", async ({ page }) => {
    await page.goto("/painel");
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
  });

  test("o destino original segue no ?next", async ({ page }) => {
    await page.goto("/movimentacoes?tipo=despesa");
    await expect(page).toHaveURL(/\/entrar\?next=%2Fmovimentacoes%3Ftipo%3Ddespesa$/);
  });

  test("todas as telas da área logada exigem login", async ({ page }) => {
    for (const path of [
      "/painel",
      "/movimentacoes",
      "/movimentacoes/nova",
      "/planejamento",
      "/historico",
      "/categorias",
    ]) {
      await page.goto(path);
      // O painel é o destino padrão após o login, então não precisa de ?next.
      await expect(page, path).toHaveURL(
        path === "/painel" ? /\/entrar$/ : `/entrar?next=${encodeURIComponent(path)}`,
      );
    }
  });

  test("a antiga demonstração /identidade-visual não é mais pública", async ({ page }) => {
    await page.goto("/identidade-visual");
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("/redefinir-senha exige sessão", async ({ page }) => {
    await page.goto("/redefinir-senha");
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("páginas públicas continuam abertas", async ({ page }) => {
    for (const path of ["/", "/cadastro", "/recuperar-senha"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : path}`));
    }
  });
});

test.describe("formulários", () => {
  test("login vazio mostra os erros em português, ligados aos campos", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar" }).click();

    const email = page.getByLabel("E-mail");
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAccessibleDescription("Informe o e-mail.");
    await expect(page.getByLabel("Senha")).toHaveAccessibleDescription("Informe a senha.");
  });

  test("cadastro aplica a política de senha e a confirmação", async ({ page }) => {
    await page.goto("/cadastro");
    await page.getByLabel("E-mail").fill("ficticio@exemplo.test");
    await page.getByLabel("Senha", { exact: true }).fill("curta");
    await page.getByLabel("Repita a senha").fill("outra");
    await page.getByRole("button", { name: "Criar conta" }).click();

    await expect(page.getByLabel("Senha", { exact: true })).toHaveAccessibleDescription(
      "Use pelo menos 10 caracteres.",
    );
    await expect(page.getByLabel("Repita a senha")).toHaveAccessibleDescription(
      "As senhas não conferem.",
    );
  });

  test("recuperação valida o e-mail", async ({ page }) => {
    await page.goto("/recuperar-senha");
    await page.getByLabel("E-mail da conta").fill("sem-arroba");
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByLabel("E-mail da conta")).toHaveAccessibleDescription(
      "E-mail inválido.",
    );
  });
});

test.describe("links de e-mail", () => {
  test("link malformado volta para /entrar com aviso, sem cache", async ({ page }) => {
    const response = await page.request.get("/auth/confirmar?type=email", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toMatch(/\/entrar\?erro=link-invalido$/);
    expect(response.headers()["cache-control"]).toContain("no-store");

    await page.goto("/auth/confirmar?token_hash=x&type=admin");
    await expect(page).toHaveURL(/\/entrar\?erro=link-invalido$/);
    // Filtra pelo texto: o Next também insere um anunciador de rota com role="alert".
    await expect(
      page.getByRole("alert").filter({ hasText: "O link expirou ou já foi usado. Peça um novo." }),
    ).toBeVisible();
  });

  test("next externo em link de e-mail nunca é seguido", async ({ page }) => {
    const response = await page.request.get(
      "/auth/confirmar?type=admin&next=https%3A%2F%2Fmalicioso.example",
      { maxRedirects: 0 },
    );
    expect(response.headers()["location"]).not.toContain("malicioso");
  });
});

test("telas de acesso carregam sem erros no console", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  for (const path of ["/entrar", "/cadastro", "/recuperar-senha"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
