// Quem pode acessar cada rota. Usado pelo proxy (src/proxy.ts) para redirecionar de forma
// otimista. Negar por padrão: toda rota não listada aqui exige sessão.
//
// Isto NÃO é a barreira de segurança: páginas e Server Actions da área logada chamam
// requireUser(), e a RLS protege os dados no banco.
import { safeRedirectPath } from "./safe-redirect";

export const SIGN_IN_PATH = "/entrar";
export const SIGN_UP_PATH = "/cadastro";
export const FORGOT_PASSWORD_PATH = "/recuperar-senha";
export const RESET_PASSWORD_PATH = "/redefinir-senha";
export const AUTH_CONFIRM_PATH = "/auth/confirmar";
export const HOME_PATH = "/painel";

/** Abertas a todos, com ou sem sessão. */
const PUBLIC_PATHS = [
  "/",
  AUTH_CONFIRM_PATH,
  // Página interna de demonstração (dados fictícios). Restringir/remover na etapa 14.
  "/identidade-visual",
];

/** Só para quem NÃO está logado (quem está logado vai para o painel). */
const GUEST_ONLY_PATHS = [SIGN_IN_PATH, SIGN_UP_PATH, FORGOT_PASSWORD_PATH];

export type RouteAccess = "public" | "guest-only" | "protected";

function matches(pathname: string, base: string): boolean {
  if (base === "/") return pathname === "/";
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function routeAccess(pathname: string): RouteAccess {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (PUBLIC_PATHS.some((base) => matches(path, base))) return "public";
  if (GUEST_ONLY_PATHS.some((base) => matches(path, base))) return "guest-only";
  return "protected";
}

export type ProxyDecision = { action: "continue" } | { action: "redirect"; to: string };

/**
 * Decide o que o proxy faz com a requisição.
 * - Rota protegida sem sessão → /entrar?next=<rota original>.
 * - Rota só para visitantes com sessão → destino de `next` (se seguro) ou o painel.
 */
export function decideRouteAccess(input: {
  pathname: string;
  search: string;
  isAuthenticated: boolean;
}): ProxyDecision {
  const access = routeAccess(input.pathname);

  if (access === "protected" && !input.isAuthenticated) {
    const next = safeRedirectPath(`${input.pathname}${input.search}`, HOME_PATH);
    const query = next === HOME_PATH ? "" : `?next=${encodeURIComponent(next)}`;
    return { action: "redirect", to: `${SIGN_IN_PATH}${query}` };
  }

  if (access === "guest-only" && input.isAuthenticated) {
    const requested = new URLSearchParams(input.search).get("next");
    return { action: "redirect", to: safeRedirectPath(requested, HOME_PATH) };
  }

  return { action: "continue" };
}
