// Proxy do Next.js 16 (antigo "middleware"): roda antes de cada requisição de página.
// 1. Renova a sessão do Supabase e grava os cookies atualizados.
// 2. Redireciona de forma OTIMISTA conforme as regras de rota do módulo auth.
// A autorização real fica em requireUser() e na RLS — nunca só aqui.
import type { NextRequest } from "next/server";

import { decideRouteAccess } from "@/modules/auth";
import { redirectWithSession, updateSession } from "@/shared/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { response, isAuthenticated } = await updateSession(request);

  const decision = decideRouteAccess({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    isAuthenticated,
  });
  if (decision.action === "redirect") {
    return redirectWithSession(response, new URL(decision.to, request.url));
  }
  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto arquivos estáticos do Next, otimização de imagens, ícones e arquivos com
    // extensão de mídia/fonte (servidos sem sessão).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|txt|xml|webm|mp4)$).*)",
  ],
};
