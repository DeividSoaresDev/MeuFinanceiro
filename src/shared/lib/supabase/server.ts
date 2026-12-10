// Cliente Supabase para Server Components, Server Actions e Route Handlers.
// Um cliente NOVO por requisição (nunca compartilhar entre requisições). Usa a chave publicável e
// a sessão do usuário nos cookies: toda consulta passa pela RLS como o próprio usuário.
//
// Identidade no servidor: use `auth.getClaims()` (valida a assinatura do JWT) ou
// `auth.getUser()`; nunca confie em `auth.getSession()` no servidor.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/shared/types/database.types";

import { SESSION_COOKIE_OPTIONS } from "./cookie-options";
import { getSupabaseEnv } from "./env";

export async function createSupabaseServerClient() {
  // cookies() primeiro: com Cache Components, é ele que marca a renderização como dinâmica (por
  // requisição) e a tira do pré-render do build.
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient<Database>(url, publishableKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components não podem gravar cookies. Sem problema: o proxy (src/proxy.ts)
          // renova a sessão e grava os cookies em toda requisição.
        }
      },
    },
  });
}

export type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
