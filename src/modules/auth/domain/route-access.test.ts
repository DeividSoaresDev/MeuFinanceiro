import { describe, expect, it } from "vitest";

import { decideRouteAccess, routeAccess } from "./route-access";

describe("routeAccess", () => {
  it.each([
    ["/", "public"],
    ["/auth/confirmar", "public"],
    ["/identidade-visual", "public"],
    ["/entrar", "guest-only"],
    ["/entrar/", "guest-only"],
    ["/cadastro", "guest-only"],
    ["/recuperar-senha", "guest-only"],
    ["/painel", "protected"],
    ["/redefinir-senha", "protected"],
    ["/movimentacoes/novo", "protected"],
    ["/entrarx", "protected"],
    ["/identidade-visualx", "protected"],
    ["/qualquer-rota-nova", "protected"],
  ] as const)("%s → %s", (path, expected) => {
    expect(routeAccess(path)).toBe(expected);
  });
});

describe("decideRouteAccess", () => {
  it("rota protegida sem sessão vai para /entrar levando o destino", () => {
    expect(
      decideRouteAccess({ pathname: "/contas", search: "?tipo=corrente", isAuthenticated: false }),
    ).toEqual({ action: "redirect", to: "/entrar?next=%2Fcontas%3Ftipo%3Dcorrente" });
  });

  it("o painel como destino não precisa de ?next", () => {
    expect(decideRouteAccess({ pathname: "/painel", search: "", isAuthenticated: false })).toEqual({
      action: "redirect",
      to: "/entrar",
    });
  });

  it("rota protegida com sessão segue", () => {
    expect(decideRouteAccess({ pathname: "/painel", search: "", isAuthenticated: true })).toEqual({
      action: "continue",
    });
  });

  it("página de visitante com sessão vai para o destino seguro ou para o painel", () => {
    expect(
      decideRouteAccess({ pathname: "/entrar", search: "?next=%2Fcontas", isAuthenticated: true }),
    ).toEqual({ action: "redirect", to: "/contas" });
    expect(
      decideRouteAccess({
        pathname: "/entrar",
        search: "?next=https%3A%2F%2Fmalicioso.example",
        isAuthenticated: true,
      }),
    ).toEqual({ action: "redirect", to: "/painel" });
  });

  it("página de visitante sem sessão e rotas públicas seguem", () => {
    expect(decideRouteAccess({ pathname: "/entrar", search: "", isAuthenticated: false })).toEqual({
      action: "continue",
    });
    expect(decideRouteAccess({ pathname: "/", search: "", isAuthenticated: false })).toEqual({
      action: "continue",
    });
  });
});
