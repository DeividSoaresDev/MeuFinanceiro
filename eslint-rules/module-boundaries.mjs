// Regra ESLint local: fronteiras entre módulos e camadas do MeuFinanceiro.
// Documentação: CLAUDE.md, seção "Fronteiras entre módulos". Testes: module-boundaries.test.ts.
//
// Áreas de src/:
//   src/modules/<m>/   módulos de domínio — a API pública é src/modules/<m>/index.ts
//   src/shared/        código genérico, sem conhecimento dos módulos
//   src/app/           rotas do Next.js (camada mais externa)
//
// Regras:
//   1. Fora do módulo <m>, só se importa `@/modules/<m>` (o index.ts), nunca arquivos internos.
//   2. src/shared não importa módulos.
//   3. Ninguém fora de src/app importa src/app.
//   4. Em src/modules/<m>/domain: nada de Next.js, React, Supabase, nem das camadas
//      application/infrastructure/ui (o domínio é puro e testável isoladamente).
//   5. Em src/modules/<m>/ui: nada de infrastructure (a UI não acessa o banco diretamente).
import path from "node:path";

const LAYERS = new Set(["domain", "application", "infrastructure", "ui"]);
const FRAMEWORK_PACKAGE = /^(?:next|react|react-dom|server-only|@supabase\/[^/]+)(?:\/|$)/;
const PUBLIC_ENTRY = /^index(?:\.(?:ts|tsx|js|mjs))?$/;

/** @param {string} p */
function toPosix(p) {
  return p.replace(/\\/g, "/");
}

/**
 * Localiza um caminho absoluto dentro de src/.
 * @param {string} absPath
 * @param {string} srcRoot
 * @returns {{ area: string, module?: string, rest: string[] } | null}
 */
function locate(absPath, srcRoot) {
  const rel = toPosix(path.relative(srcRoot, absPath));
  if (rel === "" || rel.startsWith("../") || rel === ".." || path.isAbsolute(rel)) return null;
  const segments = rel.split("/");
  if (segments[0] === "modules" && segments.length >= 2) {
    return { area: "modules", module: segments[1], rest: segments.slice(2) };
  }
  return { area: segments[0] ?? "", rest: segments.slice(1) };
}

/** @param {string[]} rest */
function layerOf(rest) {
  return LAYERS.has(rest[0] ?? "") ? rest[0] : null;
}

/** @param {string[]} rest */
function isPublicEntry(rest) {
  return rest.length === 0 || (rest.length === 1 && PUBLIC_ENTRY.test(rest[0] ?? ""));
}

/**
 * Converte o especificador em caminho absoluto, se for interno ao projeto.
 * @param {string} specifier
 * @param {string} filename
 * @param {string} srcRoot
 */
function resolveSpecifier(specifier, filename, srcRoot) {
  if (specifier.startsWith("@/")) return path.join(srcRoot, specifier.slice(2));
  if (specifier.startsWith("./") || specifier.startsWith("../") || specifier === "..") {
    return path.resolve(path.dirname(filename), specifier);
  }
  return null;
}

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Garante as fronteiras entre módulos de domínio e entre camadas.",
    },
    schema: [],
    messages: {
      crossModuleInternal:
        "O módulo '{{target}}' só pode ser importado pela API pública: use '@/modules/{{target}}'.",
      sharedImportsModule: "src/shared não pode depender de módulos de domínio ('{{target}}').",
      importsApp: "Somente src/app pode importar arquivos de src/app (rotas).",
      domainImportsFramework:
        "A camada domain deve ser pura: não importe '{{specifier}}' (Next.js, React ou Supabase).",
      domainImportsLayer:
        "A camada domain não pode depender da camada '{{layer}}' do próprio módulo.",
      uiImportsInfrastructure:
        "A UI não acessa dados diretamente: use as Server Actions de 'application', não 'infrastructure'.",
    },
  },

  create(context) {
    const srcRoot = path.join(context.cwd, "src");
    const filename = context.filename;
    const from = locate(filename, srcRoot);
    if (!from) return {};
    const fromLayer = from.area === "modules" ? layerOf(from.rest) : null;

    /**
     * @param {import("estree").Node} node
     * @param {unknown} specifier
     */
    function check(node, specifier) {
      if (typeof specifier !== "string") return;

      if (fromLayer === "domain" && FRAMEWORK_PACKAGE.test(specifier)) {
        context.report({ node, messageId: "domainImportsFramework", data: { specifier } });
        return;
      }

      const resolved = resolveSpecifier(specifier, filename, srcRoot);
      if (!resolved) return;
      const to = locate(resolved, srcRoot);
      if (!to) return;

      if (to.area === "app" && from.area !== "app") {
        context.report({ node, messageId: "importsApp" });
        return;
      }

      if (fromLayer === "domain" && to.area === "shared" && to.rest[0] === "lib") {
        if (to.rest[1] === "supabase") {
          context.report({ node, messageId: "domainImportsFramework", data: { specifier } });
          return;
        }
      }

      if (to.area !== "modules") return;
      const target = to.module ?? "";

      if (from.area === "shared") {
        context.report({ node, messageId: "sharedImportsModule", data: { target } });
        return;
      }

      const sameModule = from.area === "modules" && from.module === to.module;
      if (!sameModule) {
        if (!isPublicEntry(to.rest)) {
          context.report({ node, messageId: "crossModuleInternal", data: { target } });
        }
        return;
      }

      const toLayer = layerOf(to.rest);
      if (fromLayer === "domain" && toLayer && toLayer !== "domain") {
        context.report({ node, messageId: "domainImportsLayer", data: { layer: toLayer } });
        return;
      }
      if (fromLayer === "ui" && toLayer === "infrastructure") {
        context.report({ node, messageId: "uiImportsInfrastructure" });
      }
    }

    return {
      ImportDeclaration: (node) => check(node.source, node.source.value),
      ExportNamedDeclaration: (node) => {
        if (node.source) check(node.source, node.source.value);
      },
      ExportAllDeclaration: (node) => check(node.source, node.source.value),
      ImportExpression: (node) => {
        if (node.source.type === "Literal") check(node.source, node.source.value);
      },
    };
  },
};

export default rule;
