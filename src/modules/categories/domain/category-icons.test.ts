import { describe, expect, it } from "vitest";

import { CATEGORY_ICON_KEYS, CATEGORY_ICON_PATTERN, isCategoryIconKey } from "./category-icons";

describe("ícones de categoria", () => {
  it("todas as chaves respeitam o formato aceito pelo banco e são únicas", () => {
    for (const key of CATEGORY_ICON_KEYS) expect(key).toMatch(CATEGORY_ICON_PATTERN);
    expect(new Set(CATEGORY_ICON_KEYS).size).toBe(CATEGORY_ICON_KEYS.length);
  });

  it("reconhece só chaves conhecidas", () => {
    expect(isCategoryIconKey("food")).toBe(true);
    expect(isCategoryIconKey("extra-income")).toBe(true);
    expect(isCategoryIconKey("rocket")).toBe(false);
    expect(isCategoryIconKey(undefined)).toBe(false);
  });
});
