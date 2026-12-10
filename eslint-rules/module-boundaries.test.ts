import path from "node:path";

import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import rule from "./module-boundaries.mjs";

// O RuleTester do ESLint precisa saber quais funções de teste usar.
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
});

/** Caminho absoluto de um arquivo (fictício) dentro de src/. */
const file = (relative: string) => path.join(process.cwd(), "src", relative);

ruleTester.run("module-boundaries", rule, {
  valid: [
    {
      name: "rota importa a API pública de um módulo",
      filename: file("app/(app)/cartoes/page.tsx"),
      code: `import { planInstallments } from "@/modules/credit-cards";`,
    },
    {
      name: "rota importa o index.ts explicitamente",
      filename: file("app/(app)/cartoes/page.tsx"),
      code: `import { x } from "@/modules/credit-cards/index";`,
    },
    {
      name: "módulo importa a API pública de outro módulo",
      filename: file("modules/transactions/application/create.ts"),
      code: `import { x } from "@/modules/accounts";`,
    },
    {
      name: "módulo importa a API pública de outro por caminho relativo",
      filename: file("modules/transactions/application/create.ts"),
      code: `import { x } from "../../accounts";`,
    },
    {
      name: "dentro do mesmo módulo, application usa domain e infrastructure",
      filename: file("modules/accounts/application/create.ts"),
      code: `
        import { rule } from "../domain/balance";
        import { repo } from "../infrastructure/repository";
        import { schema } from "../schemas";`,
    },
    {
      name: "dentro do mesmo módulo, ui usa application e domain",
      filename: file("modules/accounts/ui/form.tsx"),
      code: `
        import { createAccount } from "../application/create";
        import { label } from "../domain/labels";`,
    },
    {
      name: "domain usa shared/lib (money, dates) e bibliotecas puras",
      filename: file("modules/credit-cards/domain/statement-cycle.ts"),
      code: `
        import { splitInstallments } from "@/shared/lib/money";
        import { addDays } from "../../../shared/lib/dates";
        import { format } from "date-fns";
        import { z } from "zod";`,
    },
    {
      name: "domain usa outro arquivo do próprio domain",
      filename: file("modules/credit-cards/domain/limits.ts"),
      code: `import { statementForPurchase } from "./statement-cycle";`,
    },
    {
      name: "shared usa shared",
      filename: file("shared/ui/money-text.tsx"),
      code: `import { formatMoney } from "@/shared/lib/money";`,
    },
    {
      name: "app usa app",
      filename: file("app/(app)/layout.tsx"),
      code: `import { Nav } from "./nav";`,
    },
    {
      name: "application pode usar Next.js",
      filename: file("modules/accounts/application/create.ts"),
      code: `import { revalidatePath } from "next/cache";`,
    },
    {
      name: "arquivos fora de src/ não são verificados",
      filename: path.join(process.cwd(), "tests/e2e/smoke.spec.ts"),
      code: `import { x } from "../../src/modules/accounts/domain/balance";`,
    },
    {
      name: "reexport da própria API pública",
      filename: file("modules/credit-cards/index.ts"),
      code: `export { planInstallments } from "./domain/statement-cycle";`,
    },
    {
      name: "src/proxy.ts importa a API pública de um módulo e shared",
      filename: file("proxy.ts"),
      code: `
        import { decideRouteAccess } from "@/modules/auth";
        import { updateSession } from "@/shared/lib/supabase/proxy";`,
    },
  ],

  invalid: [
    {
      name: "src/proxy.ts importa arquivo interno de um módulo",
      filename: file("proxy.ts"),
      code: `import { decideRouteAccess } from "@/modules/auth/domain/route-access";`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "auth" } }],
    },
    {
      name: "src/proxy.ts importa src/app",
      filename: file("proxy.ts"),
      code: `import { x } from "@/app/routes";`,
      errors: [{ messageId: "importsApp" }],
    },
    {
      name: "rota importa arquivo interno de um módulo",
      filename: file("app/(app)/cartoes/page.tsx"),
      code: `import { planInstallments } from "@/modules/credit-cards/domain/statement-cycle";`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "credit-cards" } }],
    },
    {
      name: "módulo importa domain de outro módulo (alias)",
      filename: file("modules/transactions/domain/totals.ts"),
      code: `import { x } from "@/modules/accounts/domain/balance";`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "accounts" } }],
    },
    {
      name: "módulo importa internals de outro por caminho relativo",
      filename: file("modules/transactions/ui/list.tsx"),
      code: `import { x } from "../../accounts/infrastructure/repository";`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "accounts" } }],
    },
    {
      name: "schemas.ts também é interno",
      filename: file("modules/transactions/application/create.ts"),
      code: `import { accountSchema } from "@/modules/accounts/schemas";`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "accounts" } }],
    },
    {
      name: "reexport de internals de outro módulo",
      filename: file("modules/reports/index.ts"),
      code: `export * from "../transactions/domain/totals";`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "transactions" } }],
    },
    {
      name: "import dinâmico de internals de outro módulo",
      filename: file("app/(app)/painel/page.tsx"),
      code: `const m = await import("@/modules/reports/application/load");`,
      errors: [{ messageId: "crossModuleInternal", data: { target: "reports" } }],
    },
    {
      name: "shared depende de um módulo",
      filename: file("shared/ui/account-badge.tsx"),
      code: `import { x } from "@/modules/accounts";`,
      errors: [{ messageId: "sharedImportsModule", data: { target: "accounts" } }],
    },
    {
      name: "módulo importa rota",
      filename: file("modules/accounts/ui/form.tsx"),
      code: `import { x } from "@/app/(app)/contas/page";`,
      errors: [{ messageId: "importsApp" }],
    },
    {
      name: "shared importa rota",
      filename: file("shared/lib/x.ts"),
      code: `import { x } from "../../app/layout";`,
      errors: [{ messageId: "importsApp" }],
    },
    {
      name: "domain importa Next.js",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { cookies } from "next/headers";`,
      errors: [{ messageId: "domainImportsFramework", data: { specifier: "next/headers" } }],
    },
    {
      name: "domain importa React",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { useState } from "react";`,
      errors: [{ messageId: "domainImportsFramework", data: { specifier: "react" } }],
    },
    {
      name: "domain importa Supabase",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { createClient } from "@supabase/supabase-js";`,
      errors: [
        { messageId: "domainImportsFramework", data: { specifier: "@supabase/supabase-js" } },
      ],
    },
    {
      name: "domain importa o cliente Supabase compartilhado",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { client } from "@/shared/lib/supabase/server";`,
      errors: [
        {
          messageId: "domainImportsFramework",
          data: { specifier: "@/shared/lib/supabase/server" },
        },
      ],
    },
    {
      name: "domain importa infrastructure do próprio módulo",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { repo } from "../infrastructure/repository";`,
      errors: [{ messageId: "domainImportsLayer", data: { layer: "infrastructure" } }],
    },
    {
      name: "domain importa application do próprio módulo",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { action } from "../application";`,
      errors: [{ messageId: "domainImportsLayer", data: { layer: "application" } }],
    },
    {
      name: "domain importa ui do próprio módulo",
      filename: file("modules/accounts/domain/balance.ts"),
      code: `import { Form } from "@/modules/accounts/ui/form";`,
      errors: [{ messageId: "domainImportsLayer", data: { layer: "ui" } }],
    },
    {
      name: "ui importa infrastructure do próprio módulo",
      filename: file("modules/accounts/ui/form.tsx"),
      code: `import { repo } from "../infrastructure/repository";`,
      errors: [{ messageId: "uiImportsInfrastructure" }],
    },
    {
      name: "várias violações no mesmo arquivo são todas apontadas",
      filename: file("modules/budgets/domain/alerts.ts"),
      code: `
        import { x } from "@/modules/transactions/domain/totals";
        import { y } from "../infrastructure/repo";
        import { z } from "next/server";`,
      errors: [
        { messageId: "crossModuleInternal" },
        { messageId: "domainImportsLayer" },
        { messageId: "domainImportsFramework" },
      ],
    },
  ],
});
