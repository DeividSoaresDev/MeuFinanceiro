import type { NextConfig } from "next";

import { securityHeaders } from "./src/shared/lib/security-headers";

// Cabeçalhos de segurança (CSP, HSTS…) em todas as respostas: regras e motivos no arquivo acima.
const SECURITY_HEADERS = securityHeaders({ isDev: process.env.NODE_ENV !== "production" });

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
  experimental: {
    // Sem cache do Turbopack em disco no `next dev` (.next/dev/cache, centenas de MB): os E2E
    // sobem um servidor novo a cada execução e a máquina de desenvolvimento tem pouco disco
    // livre. O cache do build continua (a Vercel o reaproveita entre deploys).
    turbopackFileSystemCacheForDev: false,
  },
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
