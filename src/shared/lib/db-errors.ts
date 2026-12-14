// Classificação dos erros do PostgreSQL que chegam pelo PostgREST (campo `code`, SQLSTATE).
// Serve para transformar uma restrição do banco numa mensagem para a pessoa, sem expor o erro.

export type DbErrorKind = "unique" | "foreign-key" | "check" | "permission" | "not-found" | "other";

/** Erro mínimo do supabase-js/PostgREST de que precisamos. */
export type DbError = { code?: string | null } | null | undefined;

export function dbErrorKind(error: DbError): DbErrorKind | null {
  if (!error) return null;
  switch (error.code) {
    case "23505":
      return "unique";
    case "23503":
      return "foreign-key";
    case "23514":
    case "23502":
    case "22P02":
    case "22001":
      return "check";
    case "42501":
      return "permission";
    case "PGRST116":
      return "not-found";
    default:
      return "other";
  }
}

/**
 * Erro inesperado do banco: a mensagem não traz dados da pessoa. Leva só o código do erro
 * (SQLSTATE ou PGRSTxxx), que não tem conteúdo do usuário e permite diagnosticar pelos logs.
 */
export class DataAccessError extends Error {
  constructor(operation: string, kind: DbErrorKind | null, code?: string | null) {
    const safeCode = code && /^[A-Z0-9]{5,8}$/.test(code) ? `, ${code}` : "";
    super(`Falha ao ${operation} (${kind ?? "desconhecido"}${safeCode}).`);
    this.name = "DataAccessError";
  }
}
