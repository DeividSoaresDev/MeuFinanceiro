// Origem pública do app (ex.: https://meufinanceiro.exemplo), usada nos links que o Supabase Auth
// coloca nos e-mails (confirmação de cadastro e recuperação de senha).
//
// NUNCA vem dos cabeçalhos Host/X-Forwarded-Host sem validação: eles são controlados por quem faz
// a requisição, e um link de recuperação apontando para um domínio de terceiros entregaria o
// token a esse domínio. A lista de URLs permitidas do Supabase também barra isso, mas não deve ser
// a única defesa.
//
// - APP_URL definida: é a origem, sempre (obrigatória em produção, com https; http só para
//   localhost, no build de produção rodando na própria máquina).
// - Sem APP_URL fora de produção: só localhost/127.0.0.1 da própria requisição (para usar
//   portas diferentes no desenvolvimento); qualquer outro host cai em http://localhost:3000.

const DEV_FALLBACK = "http://localhost:3000";
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/;

export class AppOriginConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppOriginConfigError";
  }
}

export function resolveAppOrigin(input: {
  appUrl: string | undefined;
  host: string | null;
  nodeEnv: string | undefined;
}): string {
  const production = input.nodeEnv === "production";

  if (input.appUrl) {
    let url: URL;
    try {
      url = new URL(input.appUrl);
    } catch {
      throw new AppOriginConfigError("APP_URL não é uma URL válida.");
    }
    // http só fora de produção ou, em produção, no próprio computador (build local testado com
    // `next start`). APP_URL é configuração do servidor, nunca vem da requisição.
    const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && (!production || loopback))) {
      throw new AppOriginConfigError("APP_URL deve usar https em produção.");
    }
    return url.origin;
  }

  if (production) {
    throw new AppOriginConfigError("APP_URL é obrigatória em produção.");
  }
  return input.host && LOCAL_HOST.test(input.host) ? `http://${input.host}` : DEV_FALLBACK;
}
