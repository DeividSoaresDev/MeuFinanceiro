// Configuração pública do Supabase (URL e chave publicável). As duas são públicas por natureza:
// a proteção dos dados vem da RLS. A service_role/secret key NUNCA entra aqui nem em variável
// NEXT_PUBLIC_*.
//
// As variáveis são lidas pelo nome completo, literal, em `process.env` (nunca por nome montado)
// para que o Next.js as inline no build.

export type SupabasePublicEnv = { url: string; publishableKey: string };

export class MissingSupabaseEnvError extends Error {
  constructor(missing: string[]) {
    super(
      `Configuração do Supabase ausente: ${missing.join(", ")}. ` +
        "Copie .env.example para .env.local e preencha com o projeto de desenvolvimento.",
    );
    this.name = "MissingSupabaseEnvError";
  }
}

export function readSupabaseEnv(source: {
  url: string | undefined;
  publishableKey: string | undefined;
}): SupabasePublicEnv {
  const missing: string[] = [];
  if (!source.url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!source.publishableKey) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!source.url || !source.publishableKey) throw new MissingSupabaseEnvError(missing);

  let parsed: URL;
  try {
    parsed = new URL(source.url);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL não é uma URL válida.");
  }
  const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(isLocal && parsed.protocol === "http:")) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL deve usar https (http só para localhost).");
  }

  return { url: parsed.origin, publishableKey: source.publishableKey };
}

export function getSupabaseEnv(): SupabasePublicEnv {
  return readSupabaseEnv({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}
