// Origem pública da requisição atual (ex.: http://localhost:3000), para montar os links que o
// Supabase Auth coloca nos e-mails. Mesmo que o cabeçalho Host seja forjado, o Supabase só aceita
// destinos da lista de URLs permitidas do projeto (site_url / additional_redirect_urls).
import { headers } from "next/headers";

export async function requestOrigin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto = list.get("x-forwarded-proto") ?? (isLocal ? "http" : "https");
  return `${proto}://${host}`;
}
