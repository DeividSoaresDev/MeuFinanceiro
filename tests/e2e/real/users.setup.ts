// Prepara os dois usuários de teste (A e B) do zero a cada execução e salva as sessões.
// Usa a Admin API oficial do Supabase Auth; nada de SQL em auth.*.
import { randomBytes } from "node:crypto";

import { expect, test as setup } from "@playwright/test";

import {
  TEST_USERS,
  adminClient,
  deleteTestUsers,
  storageStateFor,
  writeCredentials,
  type Credentials,
  type TestUserKey,
} from "./support";

setup("prepara os usuários de teste A e B", async ({ browser }) => {
  const admin = adminClient();
  await deleteTestUsers(admin); // estado limpo: apaga contas e dados de execuções anteriores

  const credentials = {} as Credentials;
  for (const key of Object.keys(TEST_USERS) as TestUserKey[]) {
    const { email, displayName } = TEST_USERS[key];
    // Senha aleatória por execução: não existe senha fixa de teste em lugar nenhum.
    const password = randomBytes(24).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (error || !data.user) throw new Error(`Falha ao criar usuário de teste (${error?.code}).`);
    credentials[key] = { id: data.user.id, email, password };
  }
  writeCredentials(credentials);

  // Login pela tela real do app (cookies httpOnly da sessão), salvando o estado para os testes.
  for (const key of Object.keys(TEST_USERS) as TestUserKey[]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/entrar");
    await expect(page.getByLabel("E-mail")).toHaveCount(1); // a página chega em partes
    await page.getByLabel("E-mail").fill(credentials[key].email);
    await page.getByLabel("Senha").fill(credentials[key].password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/painel$/);
    await context.storageState({ path: storageStateFor(key) });
    await context.close();
  }
});
