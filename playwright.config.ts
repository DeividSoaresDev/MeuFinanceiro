import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;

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
  webServer: {
    command: "npm run dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
