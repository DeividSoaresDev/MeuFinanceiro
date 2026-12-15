import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const directive = (csp: string, name: string) =>
  csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d === name || d.startsWith(`${name} `));

describe("contentSecurityPolicy", () => {
  const prod = contentSecurityPolicy({ isDev: false });

  it("só a própria origem para scripts, conexões, fontes e formulários", () => {
    expect(directive(prod, "default-src")).toBe("default-src 'self'");
    expect(directive(prod, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(directive(prod, "connect-src")).toBe("connect-src 'self'");
    expect(directive(prod, "font-src")).toBe("font-src 'self'");
    expect(directive(prod, "form-action")).toBe("form-action 'self'");
  });

  it("bloqueia object, base de outra origem e o app dentro de outro site", () => {
    expect(directive(prod, "object-src")).toBe("object-src 'none'");
    expect(directive(prod, "base-uri")).toBe("base-uri 'self'");
    expect(directive(prod, "frame-ancestors")).toBe("frame-ancestors 'none'");
  });

  it("nenhuma origem externa nem curinga", () => {
    expect(prod).not.toMatch(/https?:|\*/);
  });

  it("produção não permite eval e força https; desenvolvimento permite eval e não força", () => {
    expect(prod).not.toContain("unsafe-eval");
    expect(directive(prod, "upgrade-insecure-requests")).toBeDefined();
    const dev = contentSecurityPolicy({ isDev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "upgrade-insecure-requests")).toBeUndefined();
  });
});

describe("securityHeaders", () => {
  const keys = (isDev: boolean) => securityHeaders({ isDev }).map((h) => h.key);

  it("HSTS só em produção", () => {
    expect(keys(false)).toContain("Strict-Transport-Security");
    expect(keys(true)).not.toContain("Strict-Transport-Security");
  });

  it("cabeçalhos básicos sempre presentes", () => {
    for (const isDev of [true, false]) {
      expect(keys(isDev)).toEqual(
        expect.arrayContaining([
          "Content-Security-Policy",
          "X-Frame-Options",
          "X-Content-Type-Options",
          "Referrer-Policy",
          "Permissions-Policy",
          "Cross-Origin-Opener-Policy",
        ]),
      );
    }
  });
});
