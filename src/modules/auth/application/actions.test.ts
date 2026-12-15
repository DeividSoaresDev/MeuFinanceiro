// Server Actions com o Supabase Auth simulado: valida no servidor, não revela contas existentes,
// não segue redirecionamentos externos e exige sessão para trocar a senha.
import { beforeEach, describe, expect, it, vi } from "vitest";

const gateway = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUpWithPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  updatePassword: vi.fn(),
  signOut: vi.fn(),
  verifyEmailLink: vi.fn(),
  exchangeAuthCode: vi.fn(),
}));
const requireUser = vi.hoisted(() => vi.fn());
// IP do visitante (o limite de tentativas é por IP): cada teste usa um próprio, para os
// contadores (em memória, compartilhados pelo módulo) não se misturarem.
const client = vi.hoisted(() => ({ ip: "198.51.100.1", next: 1 }));

class RedirectSignal extends Error {
  constructor(readonly to: string) {
    super(`redirect:${to}`);
  }
}

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectSignal(to);
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": client.ip }),
}));
vi.mock("../infrastructure/auth-gateway", () => gateway);
vi.mock("./request-origin", () => ({ requestOrigin: async () => "http://localhost:3000" }));
vi.mock("./require-user", () => ({ requireUser }));

const {
  requestPasswordResetAction,
  signInAction,
  signOutAction,
  signUpAction,
  updatePasswordAction,
} = await import("./actions");
const { confirmAuthLink, INVALID_LINK_PATH } = await import("./confirm-auth-link");

const PASSWORD = "senha-ficticia-123";

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof RedirectSignal) return error.to;
    throw error;
  }
  throw new Error("esperava redirect");
}

beforeEach(() => {
  vi.clearAllMocks();
  client.next += 1;
  client.ip = `198.51.100.${client.next}`;
  for (const fn of Object.values(gateway)) fn.mockResolvedValue({ errorCode: null });
  gateway.signUpWithPassword.mockResolvedValue({ errorCode: null, hasSession: false });
  requireUser.mockResolvedValue({ id: "u1", email: null });
});

describe("signInAction", () => {
  it("valida no servidor e não chama o Auth com entrada inválida", async () => {
    const result = await signInAction({ email: "x", password: "" });
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { email: "E-mail inválido.", password: "Informe a senha." },
    });
    expect(gateway.signInWithPassword).not.toHaveBeenCalled();
  });

  it("recusa entrada que nem é objeto", async () => {
    expect((await signInAction("lixo")).ok).toBe(false);
    expect(gateway.signInWithPassword).not.toHaveBeenCalled();
  });

  it("credenciais erradas viram mensagem genérica", async () => {
    gateway.signInWithPassword.mockResolvedValue({ errorCode: "invalid_credentials" });
    expect(await signInAction({ email: "a@exemplo.test", password: "x" })).toEqual({
      ok: false,
      formError: "E-mail ou senha inválidos.",
    });
  });

  it("sucesso leva ao destino interno pedido", async () => {
    expect(
      await redirectOf(signInAction({ email: "A@Exemplo.test", password: "x", next: "/contas" })),
    ).toBe("/contas");
    expect(gateway.signInWithPassword).toHaveBeenCalledWith("a@exemplo.test", "x");
  });

  it("ignora destino externo (open redirect)", async () => {
    expect(
      await redirectOf(
        signInAction({ email: "a@exemplo.test", password: "x", next: "https://malicioso.example" }),
      ),
    ).toBe("/painel");
  });
});

describe("signUpAction", () => {
  const input = {
    displayName: "Ana",
    email: "ana@exemplo.test",
    password: PASSWORD,
    passwordConfirmation: PASSWORD,
  };

  it("envia nome e link de confirmação", async () => {
    const result = await signUpAction(input);
    expect(result.ok).toBe(true);
    expect(gateway.signUpWithPassword).toHaveBeenCalledWith({
      email: "ana@exemplo.test",
      password: PASSWORD,
      displayName: "Ana",
      emailRedirectTo: "http://localhost:3000/auth/confirmar",
    });
  });

  it("conta existente recebe a MESMA resposta de um cadastro novo", async () => {
    const fresh = await signUpAction(input);
    gateway.signUpWithPassword.mockResolvedValue({
      errorCode: "user_already_exists",
      hasSession: false,
    });
    expect(await signUpAction(input)).toEqual(fresh);
  });

  it("aplica a política de senha no servidor", async () => {
    const result = await signUpAction({
      ...input,
      password: "curta",
      passwordConfirmation: "curta",
    });
    expect(result).toMatchObject({ ok: false, fieldErrors: { password: expect.any(String) } });
    expect(gateway.signUpWithPassword).not.toHaveBeenCalled();
  });

  it("senha fraca segundo o Auth vira mensagem em português", async () => {
    gateway.signUpWithPassword.mockResolvedValue({ errorCode: "weak_password", hasSession: false });
    expect(await signUpAction(input)).toMatchObject({ ok: false, formError: /Senha fraca/ });
  });
});

describe("requestPasswordResetAction", () => {
  it("responde igual com ou sem conta, e o link volta para /redefinir-senha", async () => {
    const result = await requestPasswordResetAction({ email: "ana@exemplo.test" });
    expect(result.ok).toBe(true);
    expect(gateway.sendPasswordResetEmail).toHaveBeenCalledWith(
      "ana@exemplo.test",
      "http://localhost:3000/auth/confirmar?next=%2Fredefinir-senha",
    );
    gateway.sendPasswordResetEmail.mockResolvedValue({ errorCode: "unexpected" });
    expect(await requestPasswordResetAction({ email: "outra@exemplo.test" })).toEqual(result);
  });

  it("informa o limite de envio", async () => {
    gateway.sendPasswordResetEmail.mockResolvedValue({ errorCode: "over_email_send_rate_limit" });
    expect(await requestPasswordResetAction({ email: "ana@exemplo.test" })).toMatchObject({
      ok: false,
      formError: /Muitas tentativas/,
    });
  });
});

describe("limite de tentativas", () => {
  it("login: 8 falhas seguidas para o mesmo e-mail bloqueiam, mesmo vindo de outro IP", async () => {
    gateway.signInWithPassword.mockResolvedValue({ errorCode: "invalid_credentials" });
    const attempt = { email: "alvo@exemplo.test", password: "errada" };
    for (let i = 0; i < 8; i++) {
      expect(await signInAction(attempt)).toMatchObject({ formError: /inválidos/ });
    }
    client.ip = "203.0.113.200";
    expect(await signInAction(attempt)).toMatchObject({
      ok: false,
      formError: /Muitas tentativas/,
    });
    expect(gateway.signInWithPassword).toHaveBeenCalledTimes(8); // a bloqueada não chega ao Auth
    // Outro e-mail, do mesmo IP, continua podendo entrar.
    gateway.signInWithPassword.mockResolvedValue({ errorCode: null });
    expect(await redirectOf(signInAction({ email: "outro@exemplo.test", password: "x" }))).toBe(
      "/painel",
    );
  });

  it("login certo zera as falhas daquele e-mail", async () => {
    const attempt = { email: "zera@exemplo.test", password: "x" };
    gateway.signInWithPassword.mockResolvedValue({ errorCode: "invalid_credentials" });
    for (let i = 0; i < 7; i++) await signInAction(attempt);
    gateway.signInWithPassword.mockResolvedValue({ errorCode: null });
    await redirectOf(signInAction(attempt));
    gateway.signInWithPassword.mockResolvedValue({ errorCode: "invalid_credentials" });
    for (let i = 0; i < 7; i++) {
      expect(await signInAction(attempt)).toMatchObject({ formError: /inválidos/ });
    }
  });

  it("login: 30 tentativas do mesmo IP bloqueiam a 31ª, qualquer que seja o e-mail", async () => {
    gateway.signInWithPassword.mockResolvedValue({ errorCode: "invalid_credentials" });
    for (let i = 0; i < 30; i++) await signInAction({ email: `u${i}@exemplo.test`, password: "x" });
    expect(await signInAction({ email: "nova@exemplo.test", password: "x" })).toMatchObject({
      formError: /Muitas tentativas/,
    });
  });

  it("cadastro: 5 por IP por hora", async () => {
    const input = (n: number) => ({
      displayName: "Ana",
      email: `c${n}@exemplo.test`,
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    });
    for (let i = 0; i < 5; i++) expect((await signUpAction(input(i))).ok).toBe(true);
    expect(await signUpAction(input(5))).toMatchObject({ ok: false, formError: /Muitas/ });
    expect(gateway.signUpWithPassword).toHaveBeenCalledTimes(5);
  });

  it("recuperação: 3 por e-mail por hora, com a mesma resposta para qualquer e-mail", async () => {
    for (let i = 0; i < 3; i++) {
      expect((await requestPasswordResetAction({ email: "rec@exemplo.test" })).ok).toBe(true);
    }
    client.ip = "203.0.113.201";
    expect(await requestPasswordResetAction({ email: "rec@exemplo.test" })).toMatchObject({
      formError: /Muitas tentativas/,
    });
    expect(gateway.sendPasswordResetEmail).toHaveBeenCalledTimes(3);
  });
});

describe("updatePasswordAction", () => {
  const input = { password: PASSWORD, passwordConfirmation: PASSWORD };

  it("exige sessão antes de qualquer coisa", async () => {
    requireUser.mockImplementation(async () => {
      throw new RedirectSignal("/entrar");
    });
    expect(await redirectOf(updatePasswordAction(input))).toBe("/entrar");
    expect(gateway.updatePassword).not.toHaveBeenCalled();
  });

  it("troca a senha e volta ao painel", async () => {
    expect(await redirectOf(updatePasswordAction(input))).toBe("/painel?senha=alterada");
    expect(gateway.updatePassword).toHaveBeenCalledWith(PASSWORD);
  });

  it("senha igual à atual vira mensagem em português", async () => {
    gateway.updatePassword.mockResolvedValue({ errorCode: "same_password" });
    expect(await updatePasswordAction(input)).toMatchObject({ ok: false, formError: /diferente/ });
  });
});

describe("signOutAction", () => {
  it("encerra a sessão e vai para /entrar", async () => {
    expect(await redirectOf(signOutAction())).toBe("/entrar");
    expect(gateway.signOut).toHaveBeenCalled();
  });
});

describe("confirmAuthLink", () => {
  it("confirmação de cadastro leva ao painel", async () => {
    const to = await confirmAuthLink(new URLSearchParams({ token_hash: "h", type: "email" }));
    expect(to).toBe("/painel");
    expect(gateway.verifyEmailLink).toHaveBeenCalledWith("h", "email");
  });

  it("recuperação leva a /redefinir-senha por padrão", async () => {
    expect(await confirmAuthLink(new URLSearchParams({ token_hash: "h", type: "recovery" }))).toBe(
      "/redefinir-senha",
    );
  });

  it("não segue next externo", async () => {
    expect(
      await confirmAuthLink(
        new URLSearchParams({ token_hash: "h", type: "email", next: "//malicioso.example" }),
      ),
    ).toBe("/painel");
  });

  it("aceita o fluxo com code (PKCE)", async () => {
    expect(await confirmAuthLink(new URLSearchParams({ code: "c", next: "/contas" }))).toBe(
      "/contas",
    );
    expect(gateway.exchangeAuthCode).toHaveBeenCalledWith("c");
  });

  it("link inválido, expirado ou malformado vai para /entrar com aviso", async () => {
    gateway.verifyEmailLink.mockResolvedValue({ errorCode: "otp_expired" });
    expect(await confirmAuthLink(new URLSearchParams({ token_hash: "h", type: "email" }))).toBe(
      INVALID_LINK_PATH,
    );
    expect(await confirmAuthLink(new URLSearchParams({ type: "email" }))).toBe(INVALID_LINK_PATH);
    expect(await confirmAuthLink(new URLSearchParams({ token_hash: "h", type: "x" }))).toBe(
      INVALID_LINK_PATH,
    );
  });
});
