import type { NextConfig } from "next";

// Cabeçalhos de segurança em todas as respostas. A CSP completa (com nonce/hash, por causa do
// ThemeScript inline) fica para a Etapa 5; aqui só o que não quebra nada:
// - frame-ancestors/X-Frame-Options: o app não pode ser embutido em outro site (clickjacking).
// - nosniff: o navegador não "adivinha" tipos de conteúdo.
// - Referrer-Policy: não vaza caminho/consulta (filtros de busca) para outros sites.
// - Permissions-Policy: o app não usa câmera, microfone nem localização.
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Indicador ocioso do `next dev` desligado: em qualquer canto ele cobre um controle (seletor de
  // tema na lateral, navegação inferior ou "Sair" no celular) e intercepta os toques dos E2E.
  // Erros de compilação e de execução continuam aparecendo. Não afeta produção.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
