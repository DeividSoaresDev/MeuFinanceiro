// Cabeçalhos de segurança de todas as respostas (usados pelo next.config.ts).
//
// CSP sem nonce, de propósito: o app usa Cache Components (Partial Prerendering), e a
// documentação do Next 16 diz que CSP com nonce é incompatível com PPR (o HTML estático não tem
// como receber um nonce por requisição). Por isso scripts e estilos inline continuam permitidos
// ('unsafe-inline': scripts do próprio Next/React, o ThemeScript e os estilos do Recharts). O que
// a política garante:
// - nenhum script, estilo, fonte ou imagem de outra origem (só 'self'; imagens também data:/blob:);
// - o navegador só conversa com o próprio app (connect-src 'self'): o Supabase é chamado apenas
//   pelo servidor, então um script injetado não consegue enviar dados para fora por fetch/XHR;
// - sem <object>/<embed>, sem <base> de outra origem, formulários só para o próprio app, e o app
//   não pode ser embutido em outro site (frame-ancestors 'none').
// A defesa principal contra XSS continua sendo o React (escapa todo texto) e não usar HTML cru.

export type HeaderEntry = { key: string; value: string };

export function contentSecurityPolicy(env: { isDev: boolean }): string {
  const directives = [
    "default-src 'self'",
    // Em desenvolvimento o React usa eval para mensagens de erro detalhadas; produção não precisa.
    `script-src 'self' 'unsafe-inline'${env.isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    // Em produção (https), nenhuma requisição sai em http.
    ...(env.isDev ? [] : ["upgrade-insecure-requests"]),
  ];
  return directives.join("; ");
}

export function securityHeaders(env: { isDev: boolean }): HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(env) },
    // Redundante com frame-ancestors, para navegadores antigos.
    { key: "X-Frame-Options", value: "DENY" },
    // O navegador não "adivinha" tipos de conteúdo.
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Não vaza caminho/consulta (filtros de busca) para outros sites.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Microfone só para o próprio app (lançamento por voz); câmera, localização e pagamento, nunca.
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    // Isola a janela de páginas de outras origens abertas a partir dela (e vice-versa).
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    // Só HTTPS por 2 anos (inclusive subdomínios). Em http://localhost não se aplica.
    ...(env.isDev
      ? []
      : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}
