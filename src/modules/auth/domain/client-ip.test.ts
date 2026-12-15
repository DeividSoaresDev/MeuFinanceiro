import { describe, expect, it } from "vitest";

import { clientIpFrom } from "./client-ip";

const headersOf = (values: Record<string, string>) => new Headers(values);

describe("clientIpFrom", () => {
  it("prefere x-real-ip (definido pela Vercel)", () => {
    expect(
      clientIpFrom(headersOf({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" })),
    ).toBe("203.0.113.7");
  });

  it("usa o primeiro endereço de x-forwarded-for", () => {
    expect(clientIpFrom(headersOf({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" }))).toBe(
      "198.51.100.2",
    );
  });

  it("aceita IPv6 e normaliza para minúsculas", () => {
    expect(clientIpFrom(headersOf({ "x-real-ip": "2001:DB8::1" }))).toBe("2001:db8::1");
  });

  it("ignora valores que não são IP (chave arbitrária ou longa)", () => {
    expect(
      clientIpFrom(headersOf({ "x-real-ip": "<script>", "x-forwarded-for": "a".repeat(80) })),
    ).toBe("desconhecido");
  });

  it("sem cabeçalho, chave única", () => {
    expect(clientIpFrom(headersOf({}))).toBe("desconhecido");
  });
});
