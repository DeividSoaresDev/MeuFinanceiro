// Leitura da sessão no servidor. `getClaims()` valida a assinatura do JWT (localmente, com as
// chaves públicas do projeto, ou consultando o Auth); nunca usamos `getSession()` no servidor,
// cujo conteúdo vem do cookie sem verificação.
import { cache } from "react";

import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

export type SessionUser = { id: string; email: string | null };

/** Usuário da requisição atual, ou null. Memorizado por requisição (React `cache`). */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;

  const { sub, email } = data.claims;
  if (typeof sub !== "string" || sub.length === 0) return null;
  return { id: sub, email: typeof email === "string" ? email : null };
});
