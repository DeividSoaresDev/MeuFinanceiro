import path from "node:path";

import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Usa a configuração real do projeto (eslint.config.mjs): garante que as regras estão de fato
// ativas no `npm run lint`, e não só corretas isoladamente.
const eslint = new ESLint({ cwd: process.cwd() });

async function ruleIdsFor(relativePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, {
    filePath: path.join(process.cwd(), relativePath),
  });
  return (result?.messages ?? []).map((m) => m.ruleId ?? "parse-error");
}

describe("configuração ESLint do projeto", () => {
  it("bloqueia import de arquivo interno de outro módulo em código TypeScript", async () => {
    const ids = await ruleIdsFor(
      "src/modules/budgets/ui/x.tsx",
      `import { isCategoryIconKey } from "@/modules/categories/domain/category-icons";
export const y = isCategoryIconKey;
`,
    );
    expect(ids).toContain("local/module-boundaries");
  }, 30_000);

  it("bloqueia também `import type` de arquivo interno de outro módulo", async () => {
    const ids = await ruleIdsFor(
      "src/app/page.tsx",
      `import type { CategoryIconKey } from "@/modules/categories/domain/category-icons";
export const icon: CategoryIconKey = "food";
`,
    );
    expect(ids).toContain("local/module-boundaries");
  }, 30_000);

  it("permite importar a API pública do módulo", async () => {
    const ids = await ruleIdsFor(
      "src/app/page.tsx",
      `import type { CategoryIconKey } from "@/modules/categories";
export const icon: CategoryIconKey = "food";
`,
    );
    expect(ids).toEqual([]);
  }, 30_000);

  it("proíbe console.log no código da aplicação (risco de logar dados financeiros)", async () => {
    const ids = await ruleIdsFor("src/shared/lib/x.ts", `console.log("valor");\n`);
    expect(ids).toContain("no-console");
  }, 30_000);

  it("proíbe `any` explícito", async () => {
    const ids = await ruleIdsFor("src/shared/lib/x.ts", `export const v: any = 1;\n`);
    expect(ids).toContain("@typescript-eslint/no-explicit-any");
  }, 30_000);
});
