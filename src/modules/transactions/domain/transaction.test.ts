import { describe, expect, it } from "vitest";

import { toIsoDate } from "@/shared/lib/dates";

import { MAX_TRANSACTION_AMOUNT, groupByDate } from "./transaction";

describe("groupByDate", () => {
  it("agrupa por dia, mais recente primeiro, preservando a ordem dentro do dia", () => {
    const d = toIsoDate;
    const groups = groupByDate([
      { id: "a", occurredOn: d("2026-12-01") },
      { id: "b", occurredOn: d("2026-12-03") },
      { id: "c", occurredOn: d("2026-12-01") },
    ]);
    expect(groups.map((g) => [g.date, g.items.map((i) => i.id)])).toEqual([
      ["2026-12-03", ["b"]],
      ["2026-12-01", ["a", "c"]],
    ]);
  });

  it("lista vazia → nenhum grupo", () => {
    expect(groupByDate([])).toEqual([]);
  });
});

describe("MAX_TRANSACTION_AMOUNT", () => {
  it("é R$ 1 bilhão em centavos, igual ao CHECK do banco", () => {
    expect(MAX_TRANSACTION_AMOUNT).toBe(100_000_000_000);
  });
});
