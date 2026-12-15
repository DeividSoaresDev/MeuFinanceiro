// Roda os E2E públicos (sem conta, sem e-mail) contra um app já publicado.
// Uso: npm run test:e2e:prod-url -- https://<projeto>.vercel.app [argumentos do playwright]
import { spawnSync } from "node:child_process";

const [url, ...rest] = process.argv.slice(2);
let parsed;
try {
  parsed = new URL(url ?? "");
} catch {
  console.error(
    "Informe a URL publicada: npm run test:e2e:prod-url -- https://<projeto>.vercel.app",
  );
  process.exit(2);
}
if (parsed.protocol !== "https:") {
  console.error("A URL publicada precisa usar https.");
  process.exit(2);
}

const result = spawnSync("npx", ["playwright", "test", ...rest], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, E2E_BASE_URL: parsed.origin },
});
process.exit(result.status ?? 1);
