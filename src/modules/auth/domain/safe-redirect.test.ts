import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "./safe-redirect";

const FALLBACK = "/painel";

describe("safeRedirectPath", () => {
  it.each([
    ["/painel", "/painel"],
    ["/movimentacoes?mes=2026-12", "/movimentacoes?mes=2026-12"],
    ["/movimentacoes#lista", "/movimentacoes#lista"],
    ["/a/../b", "/b"],
    ["/redefinir-senha", "/redefinir-senha"],
  ])("aceita caminho interno %s", (input, expected) => {
    expect(safeRedirectPath(input, FALLBACK)).toBe(expected);
  });

  it.each([
    ["URL absoluta", "https://malicioso.example/painel"],
    ["protocolo relativo", "//malicioso.example"],
    ["barra invertida", "/\\malicioso.example"],
    ["barra invertida inicial", "\\\\malicioso.example"],
    ["javascript:", "javascript:alert(1)"],
    ["sem barra inicial", "painel"],
    ["quebra de linha", "/painel\n//malicioso.example"],
    ["tabulação", "/\t/malicioso.example"],
    ["vazio", ""],
    ["muito longo", `/${"a".repeat(3000)}`],
  ])("recusa %s", (_case, input) => {
    expect(safeRedirectPath(input, FALLBACK)).toBe(FALLBACK);
  });

  it.each([[undefined], [null], [42], [["/painel"]]])("recusa valor não textual %j", (input) => {
    expect(safeRedirectPath(input, FALLBACK)).toBe(FALLBACK);
  });
});
