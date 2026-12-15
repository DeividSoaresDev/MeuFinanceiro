import { describe, expect, it } from "vitest";

import { AppOriginConfigError, resolveAppOrigin } from "./app-origin";

describe("resolveAppOrigin", () => {
  it("usa APP_URL quando definida, ignorando o Host da requisição", () => {
    expect(
      resolveAppOrigin({
        appUrl: "https://app.exemplo.test/qualquer/caminho",
        host: "atacante.exemplo",
        nodeEnv: "production",
      }),
    ).toBe("https://app.exemplo.test");
  });

  it("em produção exige APP_URL com https", () => {
    expect(() =>
      resolveAppOrigin({ appUrl: undefined, host: "app.exemplo.test", nodeEnv: "production" }),
    ).toThrow(AppOriginConfigError);
    expect(() =>
      resolveAppOrigin({ appUrl: "http://app.exemplo.test", host: null, nodeEnv: "production" }),
    ).toThrow(AppOriginConfigError);
    expect(() =>
      resolveAppOrigin({ appUrl: "não é url", host: null, nodeEnv: "production" }),
    ).toThrow(AppOriginConfigError);
    // "localhost" só no nome de um domínio de verdade continua exigindo https.
    expect(() =>
      resolveAppOrigin({
        appUrl: "http://localhost.exemplo.test",
        host: null,
        nodeEnv: "production",
      }),
    ).toThrow(AppOriginConfigError);
  });

  it("em produção aceita http só para o próprio computador (build local com next start)", () => {
    for (const appUrl of ["http://localhost:3000", "http://127.0.0.1:3000"]) {
      expect(resolveAppOrigin({ appUrl, host: "atacante.exemplo", nodeEnv: "production" })).toBe(
        appUrl,
      );
    }
  });

  it.each([
    ["localhost:3000", "http://localhost:3000"],
    ["localhost:3100", "http://localhost:3100"],
    ["127.0.0.1:3000", "http://127.0.0.1:3000"],
    ["atacante.exemplo", "http://localhost:3000"],
    ["localhost.atacante.exemplo", "http://localhost:3000"],
    ["localhost:3000@atacante.exemplo", "http://localhost:3000"],
  ])("fora de produção, sem APP_URL: Host %j → %s", (host, expected) => {
    expect(resolveAppOrigin({ appUrl: undefined, host, nodeEnv: "development" })).toBe(expected);
  });

  it("sem Host, cai no padrão de desenvolvimento", () => {
    expect(resolveAppOrigin({ appUrl: undefined, host: null, nodeEnv: "test" })).toBe(
      "http://localhost:3000",
    );
  });
});
