import { describe, expect, it } from "vitest";

import {
  GENERIC_AUTH_ERROR,
  INVALID_CREDENTIALS,
  RATE_LIMITED,
  authErrorMessage,
  isExistingAccountError,
} from "./auth-errors";

describe("authErrorMessage", () => {
  it("traduz códigos conhecidos", () => {
    expect(authErrorMessage("invalid_credentials")).toBe(INVALID_CREDENTIALS);
    expect(authErrorMessage("over_email_send_rate_limit")).toBe(RATE_LIMITED);
  });

  it("usa a mensagem genérica para código desconhecido ou ausente", () => {
    expect(authErrorMessage("unexpected_failure")).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage(undefined)).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage(null)).toBe(GENERIC_AUTH_ERROR);
  });

  it("não confunde chaves herdadas de Object com códigos", () => {
    expect(authErrorMessage("constructor")).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage("__proto__")).toBe(GENERIC_AUTH_ERROR);
  });
});

describe("isExistingAccountError", () => {
  it("reconhece conta existente", () => {
    expect(isExistingAccountError("user_already_exists")).toBe(true);
    expect(isExistingAccountError("email_exists")).toBe(true);
    expect(isExistingAccountError("weak_password")).toBe(false);
  });
});
