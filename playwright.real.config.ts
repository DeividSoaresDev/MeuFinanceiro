// Testes E2E REAIS: app local (next dev) contra o projeto Supabase de DESENVOLVIMENTO.
// Exigem .env.local (URL + chave publicável) e .env.e2e.local (chave administrativa e ref do
// projeto), ambos não versionados. Ver tests/e2e/real/README.md.
//
// Ordem: setup (cria usuários A e B pela Admin API do Auth e faz login pela tela) → testes
// (desktop e celular) → teardown (apaga os usuários; os dados saem em cascata).
import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;
const PROD_SERVER = process.env.E2E_SERVER === "prod";

export default defineConfig({
  testDir: "./tests/e2e/real",
  fullyParallel: true,
  // Um worker: os dois usuários são compartilhados; evita disputar os limites do plano gratuito.
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    // Trace só dos que falham, sem o filme de capturas de tela (grava em disco durante todo
    // teste; as fotografias do DOM bastam para diagnosticar e ocupam bem menos).
    trace: { mode: "retain-on-failure", screenshots: false, snapshots: true },
    // Sem a abertura em vídeo cobrindo entrar/criar conta (testada em ../intro.spec.ts).
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "setup", testMatch: /users\.setup\.ts/, teardown: "teardown" },
    { name: "teardown", testMatch: /users\.teardown\.ts/ },
    // Cadastro/confirmação e recuperação de senha com B (recria B e troca a senha dele): roda
    // antes dos demais, que usam a sessão nova de B.
    {
      name: "auth",
      testMatch: /auth-flows\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "desktop",
      testMatch: /.*\.spec\.ts/,
      testIgnore: /auth-flows\.spec\.ts/,
      dependencies: ["auth"],
      use: { ...devices["Desktop Chrome"], storageState: "tests/e2e/.auth/a.json" },
    },
    {
      name: "mobile",
      testMatch: /.*\.spec\.ts/,
      testIgnore: [/isolation\.spec\.ts/, /auth-flows\.spec\.ts/], // isolamento é só API: 1 vez
      dependencies: ["auth"],
      use: { ...devices["Pixel 7"], storageState: "tests/e2e/.auth/a.json" },
    },
  ],
  // Nunca reaproveitar um servidor já aberto: ele poderia estar sem .env.local ou com outro.
  // E2E_SERVER=prod (npm run test:e2e:real:prod): build de produção (CSP, cookies Secure, HSTS).
  webServer: PROD_SERVER
    ? {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: false,
        timeout: 600_000,
        env: { APP_URL: baseURL },
      }
    : { command: "npm run dev", url: baseURL, reuseExistingServer: false, timeout: 120_000 },
});
