import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const LOCAL_URL = `http://localhost:${PORT}`;
const PROD_SERVER = process.env.E2E_SERVER === "prod";
// E2E_BASE_URL (npm run test:e2e:prod-url -- <url>): roda contra um app já publicado, sem subir
// servidor. Estes testes não criam contas nem enviam e-mails (só entradas inválidas e telas
// públicas), então podem apontar para produção.
const REMOTE_URL = process.env.E2E_BASE_URL;
const baseURL = REMOTE_URL ?? LOCAL_URL;

function webServer() {
  if (REMOTE_URL) return undefined;
  // E2E_SERVER=prod (npm run test:e2e:prod): build de produção, com a CSP, os cookies Secure e
  // o HSTS de produção. Padrão: `next dev`.
  if (PROD_SERVER) {
    return {
      command: "npm run build && npm run start",
      url: LOCAL_URL,
      reuseExistingServer: false,
      timeout: 600_000,
      env: { APP_URL: LOCAL_URL },
    };
  }
  return {
    command: "npm run dev",
    url: LOCAL_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  };
}

export default defineConfig({
  testDir: "./tests/e2e",
  // Testes contra o Supabase real ficam em playwright.real.config.ts (npm run test:e2e:real).
  testIgnore: ["real/**"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI || REMOTE_URL ? 2 : 0,
  // Localmente, 2 workers: com o padrão (metade dos núcleos) o `next dev` compilando as rotas e
  // vários Chromiums esgotavam a memória da máquina de 8 GB (ERR_INSUFFICIENT_RESOURCES e
  // timeouts que pareciam falhas de teste).
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "on-first-retry",
    // "Reduzir movimento": sem a abertura em vídeo cobrindo entrar/criar conta. A abertura tem
    // os próprios testes (intro.spec.ts), que voltam a "no-preference".
    contextOptions: { reducedMotion: "reduce" },
  },
  // Desktop e celular: a experiência nos dois é requisito do produto.
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: webServer(),
});
