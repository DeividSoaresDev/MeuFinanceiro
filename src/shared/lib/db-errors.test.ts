import { describe, expect, it } from "vitest";

import { DataAccessError, dbErrorKind } from "./db-errors";

describe("dbErrorKind", () => {
  it.each([
    ["23505", "unique"],
    ["23503", "foreign-key"],
    ["23514", "check"],
    ["23502", "check"],
    ["22P02", "check"],
    ["42501", "permission"],
    ["PGRST116", "not-found"],
    ["XX000", "other"],
  ])("%s → %s", (code, kind) => {
    expect(dbErrorKind({ code })).toBe(kind);
  });

  it("sem erro → null", () => {
    expect(dbErrorKind(null)).toBeNull();
    expect(dbErrorKind(undefined)).toBeNull();
  });

  it("DataAccessError não carrega dados, só a operação e o tipo", () => {
    expect(new DataAccessError("listar categorias", "other").message).toBe(
      "Falha ao listar categorias (other).",
    );
  });
});
