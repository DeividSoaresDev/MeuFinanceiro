// Apaga os usuários de teste ao final (Admin API oficial). Os dados saem em cascata.
import { rmSync } from "node:fs";

import { test as teardown } from "@playwright/test";

import { AUTH_DIR, adminClient, deleteTestUsers } from "./support";

teardown("apaga os usuários de teste", async () => {
  await deleteTestUsers(adminClient());
  rmSync(AUTH_DIR, { recursive: true, force: true }); // senhas e sessões locais da execução
});
