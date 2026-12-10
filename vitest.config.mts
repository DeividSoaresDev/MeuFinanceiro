import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Testes unitários ficam ao lado do código (src/**/*.test.ts).
    // Testes E2E (tests/e2e) são executados pelo Playwright, não pelo Vitest.
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "node",
    // Datas de competência são calculadas no fuso de referência do produto.
    env: { TZ: "America/Sao_Paulo" },
    // Temporário: removido na etapa 3, quando os primeiros testes de domínio existirem.
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/app/**"],
    },
  },
});
