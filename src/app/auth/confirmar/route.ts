// Destino dos links enviados por e-mail (confirmação de cadastro e recuperação de senha).
// Valida o token, cria a sessão (cookies) e redireciona para um caminho INTERNO.
import { NextResponse, type NextRequest } from "next/server";

import { confirmAuthLink } from "@/modules/auth";

export async function GET(request: NextRequest) {
  const destination = await confirmAuthLink(request.nextUrl.searchParams);
  const response = NextResponse.redirect(new URL(destination, request.nextUrl.origin));
  // O link carrega um token de uso único: não deixar a resposta em cache nem vazar o Referer.
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
