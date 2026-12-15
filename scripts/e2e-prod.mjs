// Roda o Playwright contra o build de produção (next build + next start), em vez do next dev.
// Uso: node scripts/e2e-prod.mjs [argumentos do playwright test]
// Ex.: node scripts/e2e-prod.mjs --config playwright.real.config.ts
// (Script em Node para funcionar igual no Windows e no Linux, sem dependência nova.)
import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["playwright", "test", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, E2E_SERVER: "prod" },
});
process.exit(result.status ?? 1);
