// Renovação da sessão do Supabase no proxy (src/proxy.ts), antes de cada requisição.
// Lê os cookies da requisição, renova o token se preciso e devolve a resposta com os cookies
// atualizados, além de indicar se há usuário autenticado (JWT validado por getClaims()).
//
// É uma checagem OTIMISTA, só para redirecionar. A autorização real acontece perto dos dados:
// requireUser() nas páginas/Server Actions e, por fim, a RLS no Postgres.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/shared/types/database.types";

import { SESSION_COOKIE_OPTIONS } from "./cookie-options";
import { MissingSupabaseEnvError, getSupabaseEnv, type SupabasePublicEnv } from "./env";

export type SessionUpdate = {
  /** Resposta "seguir" com os cookies da sessão renovada. Copie os cookies se redirecionar. */
  response: NextResponse;
  isAuthenticated: boolean;
};

export async function updateSession(request: NextRequest): Promise<SessionUpdate> {
  let env: SupabasePublicEnv;
  try {
    env = getSupabaseEnv();
  } catch (error) {
    // Sem .env.local em desenvolvimento/testes (o projeto Supabase ainda não existe): segue como
    // visitante, para que as páginas públicas continuem funcionando. Em produção, falha alto.
    if (error instanceof MissingSupabaseEnvError && process.env.NODE_ENV !== "production") {
      return { response: NextResponse.next({ request }), isAuthenticated: false };
    }
    throw error;
  }
  const { url, publishableKey } = env;
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Cabeçalhos anti-cache exigidos pelo @supabase/ssr quando grava cookies de sessão.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Não colocar código entre a criação do cliente e getClaims(): é aqui que o token é renovado.
  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && typeof data?.claims?.sub === "string";

  return { response, isAuthenticated };
}

/** Redireciona preservando os cookies de sessão renovados em `from`. */
export function redirectWithSession(from: NextResponse, to: URL): NextResponse {
  const redirect = NextResponse.redirect(to);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  const cacheControl = from.headers.get("cache-control");
  if (cacheControl) redirect.headers.set("cache-control", cacheControl);
  return redirect;
}
