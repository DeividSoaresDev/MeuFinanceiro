import { describe, expect, it } from "vitest";

import {
  authLinkSchema,
  passwordResetRequestSchema,
  passwordUpdateSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";

const VALID_PASSWORD = "senha-ficticia-123";

function firstError(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("signInSchema", () => {
  it("normaliza o e-mail (espaços e maiúsculas)", () => {
    const result = signInSchema.parse({ email: "  Ana@Exemplo.TEST ", password: "x" });
    expect(result.email).toBe("ana@exemplo.test");
  });

  it("não aplica a política de senha no login (só exige preenchimento)", () => {
    expect(signInSchema.safeParse({ email: "a@exemplo.test", password: "curta" }).success).toBe(
      true,
    );
    expect(firstError(signInSchema.safeParse({ email: "a@exemplo.test", password: "" }))).toBe(
      "Informe a senha.",
    );
  });

  it.each([
    ["", "Informe o e-mail."],
    ["sem-arroba", "E-mail inválido."],
    [`${"a".repeat(250)}@x.test`, "E-mail longo demais."],
  ])("recusa e-mail %j", (email, message) => {
    expect(firstError(signInSchema.safeParse({ email, password: "x" }))).toBe(message);
  });
});

describe("signUpSchema", () => {
  const base = {
    email: "ana@exemplo.test",
    password: VALID_PASSWORD,
    passwordConfirmation: VALID_PASSWORD,
  };

  it("aceita cadastro válido; nome vazio vira ausente", () => {
    expect(signUpSchema.parse({ ...base, displayName: "  " }).displayName).toBeUndefined();
    expect(signUpSchema.parse({ ...base, displayName: " Ana " }).displayName).toBe("Ana");
  });

  it("exige pelo menos 10 caracteres", () => {
    expect(
      firstError(
        signUpSchema.safeParse({
          ...base,
          password: "123456789",
          passwordConfirmation: "123456789",
        }),
      ),
    ).toBe("Use pelo menos 10 caracteres.");
  });

  it("limita a senha a 72 bytes (limite do bcrypt), contando acentos como 2 bytes", () => {
    const ok = "é".repeat(36); // 72 bytes
    const tooLong = "é".repeat(37); // 74 bytes, só 37 caracteres
    expect(
      signUpSchema.safeParse({ ...base, password: ok, passwordConfirmation: ok }).success,
    ).toBe(true);
    expect(
      firstError(
        signUpSchema.safeParse({ ...base, password: tooLong, passwordConfirmation: tooLong }),
      ),
    ).toBe("Senha longa demais (máximo de 72 bytes).");
  });

  it("recusa senha feita só de espaços", () => {
    const spaces = " ".repeat(12);
    expect(
      firstError(
        signUpSchema.safeParse({ ...base, password: spaces, passwordConfirmation: spaces }),
      ),
    ).toBe("A senha não pode ser só espaços.");
  });

  it("aponta a confirmação diferente no campo de confirmação", () => {
    const result = signUpSchema.safeParse({ ...base, passwordConfirmation: "outra-senha-123" });
    expect(result.error?.issues[0]).toMatchObject({
      message: "As senhas não conferem.",
      path: ["passwordConfirmation"],
    });
  });

  it("limita o nome a 80 caracteres", () => {
    expect(firstError(signUpSchema.safeParse({ ...base, displayName: "x".repeat(81) }))).toBe(
      "Use no máximo 80 caracteres.",
    );
  });
});

describe("passwordResetRequestSchema e passwordUpdateSchema", () => {
  it("pedido de redefinição só precisa de e-mail válido", () => {
    expect(passwordResetRequestSchema.safeParse({ email: "ana@exemplo.test" }).success).toBe(true);
    expect(passwordResetRequestSchema.safeParse({ email: "x" }).success).toBe(false);
  });

  it("nova senha segue a política e precisa conferir", () => {
    expect(
      passwordUpdateSchema.safeParse({
        password: VALID_PASSWORD,
        passwordConfirmation: VALID_PASSWORD,
      }).success,
    ).toBe(true);
    expect(
      passwordUpdateSchema.safeParse({ password: VALID_PASSWORD, passwordConfirmation: "x" })
        .success,
    ).toBe(false);
  });
});

describe("authLinkSchema", () => {
  it("aceita token_hash com tipo conhecido ou code", () => {
    expect(authLinkSchema.safeParse({ token_hash: "abc", type: "recovery" }).success).toBe(true);
    expect(authLinkSchema.safeParse({ code: "abc", next: "/painel" }).success).toBe(true);
  });

  it("recusa tipo desconhecido e parâmetros ausentes", () => {
    expect(authLinkSchema.safeParse({ token_hash: "abc", type: "admin" }).success).toBe(false);
    expect(authLinkSchema.safeParse({}).success).toBe(false);
  });
});
