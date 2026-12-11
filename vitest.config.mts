import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Testes unitários ficam ao lado do código (src/**/*.test.ts); eslint-rules/ testa as regras
    // de lint do projeto; tests/db testa migrações e RLS num PostgreSQL em WASM (PGlite).
    // Testes E2E (tests/e2e) são executados pelo Playwright, não pelo Vitest.
    include: ["src/**/*.test.{ts,tsx}", "eslint-rules/**/*.test.ts", "tests/db/**/*.test.ts"],
    environment: "node",
    // Fuso do processo de teste: padrão São Paulo; `npm run test:tz` repete a suíte em outros fusos
    // para provar que as regras de data não dependem do fuso da máquina.
    env: { TZ: process.env.TEST_TZ ?? "America/Sao_Paulo" },
    // Cada arquivo de tests/db sobe um PostgreSQL em WASM (centenas de MB). Com muitos em paralelo
    // a máquina de desenvolvimento (8 GB) fica sem memória e os workers morrem: limita a 3.
    maxWorkers: 3,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/app/**"],
    },
  },
});
