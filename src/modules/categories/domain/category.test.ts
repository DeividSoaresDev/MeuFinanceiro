import { describe, expect, it } from "vitest";

import { moveInOrder, nextSortOrder, sortCategories, sortOrderUpdates } from "./category";

describe("sortCategories", () => {
  it("ordena por sort_order e desempata pelo nome em pt-BR", () => {
    const sorted = sortCategories([
      { name: "Saúde", sortOrder: 1 },
      { name: "Educação", sortOrder: 1 },
      { name: "Moradia", sortOrder: 0 },
    ]);
    expect(sorted.map((c) => c.name)).toEqual(["Moradia", "Educação", "Saúde"]);
  });
});

describe("moveInOrder", () => {
  const ids = ["a", "b", "c"];

  it("sobe e desce uma posição", () => {
    expect(moveInOrder(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("não move além das pontas nem ids desconhecidos", () => {
    expect(moveInOrder(ids, "a", "up")).toBeNull();
    expect(moveInOrder(ids, "c", "down")).toBeNull();
    expect(moveInOrder(ids, "x", "up")).toBeNull();
  });

  it("não altera a lista original", () => {
    moveInOrder(ids, "b", "up");
    expect(ids).toEqual(["a", "b", "c"]);
  });
});

describe("sortOrderUpdates", () => {
  it("devolve só o que muda para a ordem ficar 0, 1, 2…", () => {
    const current = [
      { id: "a", sortOrder: 0 },
      { id: "b", sortOrder: 1 },
      { id: "c", sortOrder: 2 },
    ];
    expect(sortOrderUpdates(current, ["b", "a", "c"])).toEqual([
      { id: "b", sortOrder: 0 },
      { id: "a", sortOrder: 1 },
    ]);
  });

  it("normaliza buracos e empates", () => {
    const current = [
      { id: "a", sortOrder: 5 },
      { id: "b", sortOrder: 5 },
      { id: "c", sortOrder: 9 },
    ];
    expect(sortOrderUpdates(current, ["a", "b", "c"])).toEqual([
      { id: "a", sortOrder: 0 },
      { id: "b", sortOrder: 1 },
      { id: "c", sortOrder: 2 },
    ]);
  });
});

describe("nextSortOrder", () => {
  it("vem depois da última; 0 quando não há nenhuma", () => {
    expect(nextSortOrder([])).toBe(0);
    expect(nextSortOrder([{ sortOrder: 3 }, { sortOrder: 7 }])).toBe(8);
  });
});
