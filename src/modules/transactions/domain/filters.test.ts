import { describe, expect, it } from "vitest";

import { toIsoDate, toYearMonth } from "@/shared/lib/dates";

import {
  MAX_LIMIT,
  PAGE_SIZE,
  filtersToSearchParams,
  hasExtraFilters,
  monthTransactionsHref,
  normalizeSearch,
  parseTransactionFilters,
  periodBounds,
  shiftMonth,
  transactionsHref,
} from "./filters";

describe("transactionsHref / monthTransactionsHref", () => {
  it("monta o endereço da lista só com o que difere do padrão", () => {
    const filters = parseTransactionFilters({ mes: "2026-11", limite: "100" }, TODAY_FOR_HREF);
    expect(transactionsHref(filters)).toBe("/movimentacoes?mes=2026-11&limite=100");
  });

  it("lista de um mês filtrada por tipo e categoria (links do painel e do histórico)", () => {
    expect(
      monthTransactionsHref(toYearMonth("2026-12"), {
        kind: "expense",
        categoryId: "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b",
      }),
    ).toBe(
      "/movimentacoes?mes=2026-12&tipo=despesa&categoria=3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b",
    );
    expect(monthTransactionsHref(toYearMonth("2026-12"))).toBe("/movimentacoes?mes=2026-12");
  });

  it("o endereço gerado volta aos mesmos filtros", () => {
    const original = parseTransactionFilters(
      { de: "2026-01-01", ate: "2026-03-31", tipo: "receita", busca: "bônus" },
      TODAY_FOR_HREF,
    );
    const query = new URL(transactionsHref(original), "http://x").searchParams;
    expect(parseTransactionFilters(Object.fromEntries(query), TODAY_FOR_HREF)).toEqual(original);
  });
});

const TODAY_FOR_HREF = toIsoDate("2026-12-10");

const TODAY = toIsoDate("2026-12-10");
const ID = "3F2B8C1E-5D4A-4E6F-9A7B-1C2D3E4F5A6B";

describe("parseTransactionFilters", () => {
  it("sem parâmetros: mês atual, sem filtros extras", () => {
    expect(parseTransactionFilters({}, TODAY)).toEqual({
      period: { type: "month", month: "2026-12" },
      kind: null,
      categoryId: null,
      search: null,
      limit: PAGE_SIZE,
    });
  });

  it("lê mês, tipo, categoria, busca e limite", () => {
    expect(
      parseTransactionFilters(
        {
          mes: "2026-11",
          tipo: "receita",
          categoria: ID,
          busca: "  mercado   bairro ",
          limite: "120",
        },
        TODAY,
      ),
    ).toEqual({
      period: { type: "month", month: "2026-11" },
      kind: "income",
      categoryId: ID.toLowerCase(),
      search: "mercado bairro",
      limit: 150,
    });
  });

  it("intervalo de datas tem prioridade sobre o mês e é ordenado", () => {
    expect(
      parseTransactionFilters({ mes: "2026-11", de: "2026-12-31", ate: "2026-10-01" }, TODAY)
        .period,
    ).toEqual({ type: "range", from: "2026-10-01", to: "2026-12-31" });
  });

  it("intervalo é limitado às datas aceitas pelo banco", () => {
    expect(parseTransactionFilters({ de: "1990-01-01", ate: "2200-01-01" }, TODAY).period).toEqual({
      type: "range",
      from: "2000-01-01",
      to: "2099-12-31",
    });
  });

  it.each([
    ["mês inválido", { mes: "2026-13" }],
    ["data inexistente", { de: "2026-02-30", ate: "2026-03-01" }],
    ["só uma ponta do intervalo", { de: "2026-11-01" }],
  ])("%s cai no mês atual", (_case, params) => {
    expect(parseTransactionFilters(params, TODAY).period).toEqual({
      type: "month",
      month: "2026-12",
    });
  });

  it("ignora tipo, categoria e limite inválidos", () => {
    const filters = parseTransactionFilters(
      { tipo: "qualquer", categoria: "abc", limite: "-5" },
      TODAY,
    );
    expect(filters).toMatchObject({ kind: null, categoryId: null, limit: PAGE_SIZE });
  });

  it("limite tem teto", () => {
    expect(parseTransactionFilters({ limite: "99999" }, TODAY).limit).toBe(MAX_LIMIT);
  });

  it("aceita parâmetros repetidos usando o primeiro", () => {
    expect(parseTransactionFilters({ tipo: ["despesa", "receita"] }, TODAY).kind).toBe("expense");
  });
});

describe("normalizeSearch", () => {
  it("remove controles, junta espaços, corta em 80 e devolve null se vazio", () => {
    expect(normalizeSearch(" a\u0000b\n c ")).toBe("a b c");
    expect(normalizeSearch("   ")).toBeNull();
    expect(normalizeSearch(undefined)).toBeNull();
    expect(normalizeSearch("x".repeat(100))).toHaveLength(80);
  });
});

describe("periodBounds", () => {
  it("mês vai do dia 1 ao último dia", () => {
    expect(periodBounds({ type: "month", month: "2028-02" as never })).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
  });
});

describe("shiftMonth e filtersToSearchParams", () => {
  it("navega para o mês anterior mantendo os filtros e volta a paginação ao início", () => {
    const filters = parseTransactionFilters(
      { mes: "2027-01", tipo: "despesa", limite: "100" },
      TODAY,
    );
    const previous = shiftMonth(filters, -1);
    expect(filtersToSearchParams(previous).toString()).toBe("mes=2026-12&tipo=despesa");
  });

  it("ida e volta pela URL preserva os filtros", () => {
    const filters = parseTransactionFilters(
      { de: "2026-01-01", ate: "2026-03-31", categoria: ID, busca: "café & pão", limite: "100" },
      TODAY,
    );
    const params = Object.fromEntries(filtersToSearchParams(filters));
    expect(parseTransactionFilters(params, TODAY)).toEqual(filters);
  });

  it("hasExtraFilters ignora o período", () => {
    expect(hasExtraFilters(parseTransactionFilters({ mes: "2026-01" }, TODAY))).toBe(false);
    expect(hasExtraFilters(parseTransactionFilters({ busca: "x" }, TODAY))).toBe(true);
  });
});
