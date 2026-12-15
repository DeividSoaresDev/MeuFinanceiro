import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;
const PROD_SERVER = process.env.E2E_SERVER === "prod";

export default defineConfig({
  testDir: "./tests/e2e",
  // Testes contra o Supabase real ficam em playwright.real.config.ts (npm run test:e2e:real).
  testIgnore: ["real/**"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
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
  },
  // Desktop e celular: a experiência nos dois é requisito do produto.
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  // E2E_SERVER=prod (npm run test:e2e:prod): build de produção, com a CSP, os cookies Secure e o
  // HSTS de produção. Padrão: `next dev`.
  webServer: PROD_SERVER
    ? {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: false,
        timeout: 600_000,
        env: { APP_URL: baseURL },
      }
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
