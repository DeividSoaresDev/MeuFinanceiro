// Origem pública do app para os links dos e-mails do Supabase Auth. Não confia nos cabeçalhos
// Host/X-Forwarded-Host: a regra está em shared/lib/app-origin.ts (APP_URL; em desenvolvimento,
// só localhost).
import { headers } from "next/headers";

import { resolveAppOrigin } from "@/shared/lib/app-origin";

export async function requestOrigin(): Promise<string> {
  const list = await headers();
  return resolveAppOrigin({
    appUrl: process.env.APP_URL,
    host: list.get("host"),
    nodeEnv: process.env.NODE_ENV,
  });
}
