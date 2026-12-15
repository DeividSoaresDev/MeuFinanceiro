// Cadastro com confirmação de e-mail, login, recuperação e redefinição de senha, contra o
// Supabase Auth real, com o usuário de teste B (roda depois do setup e antes dos demais testes).
//
// O que NÃO dá para testar aqui: a entrega do e-mail. O Auth hospedado recusa o domínio reservado
// .test no cadastro público (email_address_invalid), e não há caixa postal de teste sem Docker.
// Por isso o link do e-mail é gerado pela Admin API (auth.admin.generateLink, sem enviar nada):
// é o mesmo token_hash que o modelo de e-mail coloca no link, e o teste abre a URL exatamente no
// formato dos modelos de supabase/templates (verificado em src/modules/auth/email-templates.test.ts).
import { randomBytes } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import {
  TEST_USERS,
  adminClient,
  readCredentials,
  storageStateFor,
  writeCredentials,
} from "./support";

test.describe.configure({ mode: "serial" });

const B = TEST_USERS.b;

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/entrar");
  // A página chega em partes (formulário estático, depois o com os parâmetros da URL, num bloco
  // oculto até o React trocar): espera sobrar um só.
  await expect(page.getByLabel("E-mail")).toHaveCount(1);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** Recria B como o cadastro deixa a conta: existente, mas com o e-mail ainda não confirmado. */
async function recreateUnconfirmedB(password: string): Promise<string> {
  const admin = adminClient();
  const { b } = readCredentials();
  const removed = await admin.auth.admin.deleteUser(b.id);
  if (removed.error) throw new Error(`Falha ao apagar B (${removed.error.code}).`);
  const { data, error } = await admin.auth.admin.createUser({
    email: B.email,
    password,
    email_confirm: false,
    user_metadata: { display_name: B.displayName },
  });
  if (error || !data.user) throw new Error(`Falha ao recriar B (${error?.code}).`);
  writeCredentials({ ...readCredentials(), b: { id: data.user.id, email: B.email, password } });
  return data.user.id;
}

/** O token que iria no e-mail, sem enviar e-mail. */
async function emailTokenHash(type: "signup" | "recovery", password?: string): Promise<string> {
  const admin = adminClient();
  const { data, error } =
    type === "signup"
      ? await admin.auth.admin.generateLink({ type, email: B.email, password: password ?? "" })
      : await admin.auth.admin.generateLink({ type, email: B.email });
  if (error) throw new Error(`generateLink ${type} falhou (${error.code}).`);
  return data.properties.hashed_token;
}

test("cadastro: sem confirmar não entra; o link do e-mail confirma, entra e não vale duas vezes", async ({
  browser,
}) => {
  const password = randomBytes(24).toString("base64url");
  await recreateUnconfirmedB(password);
  const context = await browser.newContext(); // visitante, sem sessão
  const page = await context.newPage();
  try {
    await signIn(page, B.email, password);
    await expect(page.getByText(/Confirme seu e-mail antes de entrar/)).toBeVisible();
    await expect(page).toHaveURL(/\/entrar/);

    // Link no formato de supabase/templates/confirmation.html.
    const link = `/auth/confirmar?token_hash=${await emailTokenHash("signup", password)}&type=email`;
    await page.goto(link);
    await expect(page).toHaveURL(/\/painel$/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Painel" })).toBeVisible();

    // Conta nova já tem as categorias iniciais (criadas no cadastro, pelo banco).
    await page.goto("/categorias");
    await expect(page.getByRole("heading", { name: /Categorias de despesa \(9\)/ })).toBeVisible({
      timeout: 20_000,
    });

    // O mesmo link não vale de novo.
    const reuse = await browser.newContext();
    const again = await reuse.newPage();
    await again.goto(link);
    await expect(again).toHaveURL(/\/entrar\?erro=link-invalido/);
    await reuse.close();
  } finally {
    await context.close();
  }
});

test("recuperação: pedido neutro, link do e-mail, nova senha; a antiga deixa de valer", async ({
  browser,
}) => {
  const oldPassword = readCredentials().b.password;
  const newPassword = randomBytes(24).toString("base64url");
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    // Pedido pela tela: resposta neutra (não revela se a conta existe).
    await page.goto("/recuperar-senha");
    await page.getByLabel("E-mail da conta").fill(B.email);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(
      page.getByText(/Se houver uma conta com este e-mail|Muitas tentativas seguidas/),
    ).toBeVisible();

    // Link no formato de supabase/templates/recovery.html.
    const hash = await emailTokenHash("recovery");
    await page.goto(`/auth/confirmar?token_hash=${hash}&type=recovery&next=/redefinir-senha`);
    await expect(page).toHaveURL(/\/redefinir-senha$/, { timeout: 20_000 });
    const form = page.getByRole("form", { name: "Nova senha" });
    await form.getByLabel("Nova senha", { exact: true }).fill(newPassword);
    await form.getByLabel("Repita a nova senha").fill(newPassword);
    await form.getByRole("button", { name: "Salvar nova senha" }).click();
    await expect(page).toHaveURL(/\/painel\?senha=alterada$/, { timeout: 20_000 });
    await expect(page.getByRole("status").filter({ hasText: "Senha alterada." })).toBeVisible();

    // Sair encerra a sessão: a área logada volta a pedir login.
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar/);
    await page.goto("/painel");
    await expect(page).toHaveURL(/\/entrar/);

    // A senha antiga não entra mais; a nova entra.
    await signIn(page, B.email, oldPassword);
    await expect(page.getByText("E-mail ou senha inválidos.")).toBeVisible();
    await signIn(page, B.email, newPassword);
    await expect(page).toHaveURL(/\/painel$/, { timeout: 20_000 });

    // Os demais testes continuam com B: credenciais e sessão novas.
    writeCredentials({
      ...readCredentials(),
      b: { ...readCredentials().b, password: newPassword },
    });
    await context.storageState({ path: storageStateFor("b") });
  } finally {
    await context.close();
  }
});
