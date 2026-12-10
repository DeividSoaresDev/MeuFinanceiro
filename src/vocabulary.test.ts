// Regra fundamental do MeuFinanceiro (CLAUDE.md): o app trabalha só com receitas e despesas
// registradas. Nenhum texto, comentário ou identificador em src/ pode trazer de volta saldo
// bancário, patrimônio, contas bancárias, cartões, faturas, parcelas ou investimentos.
// Use: "Receitas do mês", "Despesas do mês", "Resultado do mês", "Gastos por categoria",
// "Limite restante do orçamento".
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SRC = path.dirname(fileURLToPath(import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const SCANNED = /\.(?:ts|tsx|css|md|json)$/;

/** Termos proibidos, já sem acentos e em minúsculas (o texto é normalizado igual). */
const FORBIDDEN: readonly { term: string; pattern: RegExp }[] = [
  { term: "saldo", pattern: /\bsaldos?\b/ },
  { term: "patrimônio", pattern: /\bpatrimoni(?:o|al|ais)\b/ },
  { term: "dinheiro disponível", pattern: /\bdinheiro disponivel\b/ },
  { term: "conta bancária", pattern: /\bcontas? bancarias?\b/ },
  { term: "conta corrente/poupança", pattern: /\bcontas? (?:corrente|poupanca)s?\b/ },
  { term: "cartão de crédito", pattern: /\bcart(?:ao|oes) de credito\b/ },
  { term: "limite de crédito", pattern: /\blimites? de credito\b/ },
  { term: "fatura", pattern: /\bfaturas?\b/ },
  { term: "parcela", pattern: /\bparcel(?:a|as|amento|amentos|ado|ada|ar)\b/ },
  { term: "investimento", pattern: /\binvestiment(?:o|os)\b/ },
  { term: "carteira", pattern: /\bcarteiras?\b/ },
  { term: "transferência", pattern: /\btransferencias?\b/ },
  // Identificadores em inglês dos mesmos conceitos.
  { term: "balance", pattern: /\b(?:bank|account|available|current)[ _-]?balances?\b/ },
  { term: "net worth", pattern: /\bnet[ _-]?worth\b/ },
  { term: "credit card", pattern: /\bcredit[ _-]?cards?\b/ },
  { term: "installment", pattern: /\binstallments?\b/ },
  { term: "investment", pattern: /\binvestments?\b/ },
];

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/_/g, " "); // SNAKE_CASE: "_" conta como letra para \b
}

/** Separa camelCase/PascalCase para que `creditCard` e `netWorth` também sejam pegos. */
function splitIdentifiers(text: string): string {
  return text.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function findForbiddenTerms(text: string): string[] {
  const lines = normalize(splitIdentifiers(text)).split("\n");
  const found: string[] = [];
  lines.forEach((line, index) => {
    for (const { term, pattern } of FORBIDDEN) {
      if (pattern.test(line)) found.push(`${index + 1}: ${term}`);
    }
  });
  return found;
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(full);
    return SCANNED.test(entry.name) && full !== SELF ? [full] : [];
  });
}

describe("vocabulário do MeuFinanceiro", () => {
  it("nenhum arquivo de src/ usa termos de saldo bancário, patrimônio, cartões ou parcelas", () => {
    const files = filesUnder(SRC);
    expect(files.length).toBeGreaterThan(20);

    const violations = files.flatMap((file) =>
      findForbiddenTerms(readFileSync(file, "utf8")).map(
        (hit) => `${path.relative(SRC, file)}:${hit}`,
      ),
    );
    expect(violations).toEqual([]);
  });

  describe("controle negativo: cada termo é detectado", () => {
    it.each([
      ["Saldo em contas", "saldo"],
      ["SALDOS do mês", "saldo"],
      ["Evolução do patrimônio", "patrimônio"],
      ["Dinheiro disponível", "dinheiro disponível"],
      ["Contas bancárias", "conta bancária"],
      ["Conta corrente", "conta corrente/poupança"],
      ["Conta poupança", "conta corrente/poupança"],
      ["Cartão de crédito", "cartão de crédito"],
      ["Limite de crédito", "limite de crédito"],
      ["Fatura de janeiro", "fatura"],
      ["Compra parcelada em 3x", "parcela"],
      ["Parcela 2/10", "parcela"],
      ["Investimentos", "investimento"],
      ["Carteira digital", "carteira"],
      ["Transferência entre contas", "transferência"],
      ["const availableBalance = 0", "balance"],
      ["DEMO_NET_WORTH", "net worth"],
      ["creditCard", "credit card"],
      ["splitInstallments", "installment"],
      ["investments table", "investment"],
    ])("%j → %s", (text, term) => {
      expect(findForbiddenTerms(text)).toEqual([`1: ${term}`]);
    });
  });

  it("não acusa o vocabulário permitido", () => {
    const allowed = [
      "Receitas do mês",
      "Despesas do mês",
      "Resultado do mês",
      "Gastos por categoria",
      "Limite restante do orçamento",
      "Criar conta",
      "Entrar na sua conta",
      "Compras",
      "Salário",
      "text-balance",
    ].join("\n");
    expect(findForbiddenTerms(allowed)).toEqual([]);
  });
});
