// Verificações de qualidade comuns aos E2E locais e reais:
// - acessibilidade automática (axe-core, regras WCAG 2.0/2.1/2.2 níveis A e AA). Não substitui a
//   revisão manual (teclado, leitor de tela), mas pega contraste, rótulos, nomes acessíveis,
//   estrutura de títulos e ARIA inválido;
// - erros no console e exceções da página (inclui violações da CSP, que o navegador registra como
//   erro no console).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Falha listando cada violação (regra, impacto e os primeiros elementos afetados). */
export async function expectNoA11yViolations(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const report = violations.map((v) => {
    const targets = v.nodes
      .slice(0, 3)
      .map((n) => `    ${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`)
      .join("\n");
    return `[${v.impact}] ${v.id}: ${v.help}\n${targets}`;
  });
  expect(report, `${label}:\n${report.join("\n")}`).toEqual([]);
}

/**
 * Passa a registrar erros do console e exceções da página. Devolve a lista (viva): confira com
 * `expect(errors).toEqual([])` no fim. Ignora só o aviso de download do React DevTools.
 */
export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`exceção: ${error.message}`));
  return errors;
}
