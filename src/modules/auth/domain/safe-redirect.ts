// Proteção contra "open redirect": o destino pós-login (`?next=`) vem da URL e é controlável por
// terceiros. Só aceitamos caminhos RELATIVOS da própria aplicação; qualquer outra coisa vira o
// destino padrão.

const PLACEHOLDER_ORIGIN = "https://meufinanceiro.invalid";

/**
 * Devolve `candidate` se for um caminho interno seguro (`/algo?x=1#y`), senão `fallback`.
 * Recusa URLs absolutas, protocolo relativo (`//host`), barras invertidas (que navegadores tratam
 * como `/`), caracteres de controle e esquemas como `javascript:`.
 */
export function safeRedirectPath(candidate: unknown, fallback: string): string {
  if (typeof candidate !== "string" || candidate.length === 0 || candidate.length > 2048) {
    return fallback;
  }
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (candidate.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(candidate)) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(candidate, PLACEHOLDER_ORIGIN);
  } catch {
    return fallback;
  }
  if (parsed.origin !== PLACEHOLDER_ORIGIN) return fallback;

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
