import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

import moduleBoundaries from "./eslint-rules/module-boundaries.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Código da aplicação.
    files: ["src/**/*.{ts,tsx,js,jsx,mjs}"],
    plugins: { local: { rules: { "module-boundaries": moduleBoundaries } } },
    rules: {
      // Nunca registrar dados financeiros/pessoais em log (ver CLAUDE.md).
      "no-console": ["error", { allow: ["warn", "error"] }],
      // Fronteiras entre módulos e camadas (ver CLAUDE.md, "Fronteiras entre módulos").
      "local/module-boundaries": "error",
    },
  },
  // Desliga regras de estilo que conflitam com o Prettier (deve vir por último).
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Artefatos de teste.
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
