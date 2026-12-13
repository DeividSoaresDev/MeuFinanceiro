import { describe, expect, it } from "vitest";

import { toYearMonth } from "@/shared/lib/dates";

import { historyHref, parseHistoryParams } from "./history-params";

const CURRENT = toYearMonth("2026-12");
const ID = "3F2B8C1E-5D4A-4E6F-9A7B-1C2D3E4F5A6B";

describe("parseHistoryParams", () => {
  it("padrão: 12 meses até o mês atual, comparando com o mês anterior", () => {
    expect(parseHistoryParams({}, CURRENT)).toEqual({
      end: "2026-12",
      length: 12,
      categoryId: null,
      compareA: "2026-12",
      compareB: "2026-11",
    });
  });

  it("lê período, categoria e meses comparados", () => {
    expect(
      parseHistoryParams(
        { ate: "2026-06", meses: "6", categoria: ID, a: "2026-03", b: "2025-03" },
        CURRENT,
      ),
    ).toEqual({
      end: "2026-06",
      length: 6,
      categoryId: ID.toLowerCase(),
      compareA: "2026-03",
      compareB: "2025-03",
    });
  });

  it("ignora valores inválidos e limita meses futuros ao mês atual", () => {
    expect(
      parseHistoryParams(
        { ate: "2027-05", meses: "7", categoria: "x'; drop", a: "2030-01", b: "nada" },
        CURRENT,
      ),
    ).toEqual({
      end: "2026-12",
      length: 12,
      categoryId: null,
      compareA: "2026-12",
      compareB: "2026-11",
    });
  });
});

describe("historyHref", () => {
  it("só põe na URL o que difere do padrão, e volta aos mesmos parâmetros", () => {
    const params = parseHistoryParams({ ate: "2026-06", meses: "3", categoria: ID }, CURRENT);
    const href = historyHref(params, CURRENT);
    expect(href).toBe(`/historico?ate=2026-06&meses=3&categoria=${ID.toLowerCase()}`);
    const query = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseHistoryParams(query, CURRENT)).toMatchObject({
      end: "2026-06",
      length: 3,
      categoryId: ID.toLowerCase(),
    });
    expect(historyHref(parseHistoryParams({}, CURRENT), CURRENT)).toBe("/historico");
  });
});
