// Opções dos cookies de sessão do Supabase. O padrão do @supabase/ssr é httpOnly: false, para que
// um cliente de navegador leia a sessão. Aqui toda a autenticação acontece no servidor (Server
// Components, Server Actions, proxy), então os tokens ficam fora do alcance de JavaScript na
// página (mitiga roubo de sessão por XSS). Se um dia for preciso o cliente de navegador (ex.:
// Realtime), esta decisão precisa ser revista.
import type { CookieOptionsWithName } from "@supabase/ssr";

export const SESSION_COOKIE_OPTIONS: CookieOptionsWithName = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  // Em desenvolvimento o site roda em http://localhost.
  secure: process.env.NODE_ENV === "production",
};
