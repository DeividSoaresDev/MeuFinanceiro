import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

// Fuso do processo de teste: padrão São Paulo; `npm run test:tz` repete a suíte em outros fusos
// para provar que as regras de data não dependem do fuso da máquina.
const env = { TZ: process.env.TEST_TZ ?? "America/Sao_Paulo" };

export default defineConfig({
  resolve: { alias },
  test: {
    // Testes E2E (tests/e2e) são executados pelo Playwright, não pelo Vitest.
    maxWorkers: 3,
    projects: [
      {
        // Unitários ao lado do código (src/**/*.test.ts) e testes das regras de lint do projeto.
        resolve: { alias },
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}", "eslint-rules/**/*.test.ts"],
          environment: "node",
          env,
        },
      },
      {
        // Migrações e RLS num PostgreSQL em WASM (PGlite). Cada arquivo compila o WASM do
        // PostgreSQL (centenas de MB de memória do V8 durante a compilação). Vários ao mesmo
        // tempo esgotavam a memória da máquina de desenvolvimento (8 GB) e o worker morria com
        // "Fatal process out of memory: Zone". Um arquivo de banco por vez resolve, e os testes
        // unitários continuam em paralelo ao lado.
        resolve: { alias },
        test: {
          name: "db",
          include: ["tests/db/**/*.test.ts"],
          environment: "node",
          env,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/app/**"],
    },
  },
});
