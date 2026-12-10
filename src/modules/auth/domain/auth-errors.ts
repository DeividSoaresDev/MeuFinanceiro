// Tradução dos códigos de erro do Supabase Auth para mensagens em pt-BR.
// Regras:
// - Nunca revelar se um e-mail está cadastrado (login, cadastro e recuperação usam mensagens que
//   servem aos dois casos).
// - Nunca repassar a mensagem original do provedor (pode conter dados ou detalhes internos).

export const GENERIC_AUTH_ERROR = "Não foi possível concluir agora. Tente novamente em instantes.";
export const INVALID_CREDENTIALS = "E-mail ou senha inválidos.";
export const RATE_LIMITED = "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.";
export const LINK_INVALID = "O link expirou ou já foi usado. Peça um novo.";

const MESSAGES: Record<string, string> = {
  invalid_credentials: INVALID_CREDENTIALS,
  email_not_confirmed:
    "Confirme seu e-mail antes de entrar. Procure a mensagem de confirmação na sua caixa de entrada.",
  weak_password:
    "Senha fraca. Use pelo menos 10 caracteres, misturando letras, números e símbolos.",
  same_password: "A nova senha precisa ser diferente da atual.",
  reauthentication_needed: "Por segurança, entre novamente antes de trocar a senha.",
  reauthentication_not_valid: "Por segurança, entre novamente antes de trocar a senha.",
  over_request_rate_limit: RATE_LIMITED,
  over_email_send_rate_limit: RATE_LIMITED,
  otp_expired: LINK_INVALID,
  flow_state_expired: LINK_INVALID,
  flow_state_not_found: LINK_INVALID,
  bad_code_verifier: LINK_INVALID,
  signup_disabled: "Novos cadastros estão temporariamente desativados.",
  email_address_invalid: "E-mail inválido.",
  // Códigos nossos (auth-gateway): ambiente sem .env.local, falha inesperada.
  not_configured:
    "A autenticação ainda não está configurada neste ambiente (projeto Supabase pendente).",
};

/** Mensagem para o usuário a partir do código de erro do Supabase Auth (ou genérica). */
export function authErrorMessage(code: string | undefined | null): string {
  if (!code || !Object.hasOwn(MESSAGES, code)) return GENERIC_AUTH_ERROR;
  return MESSAGES[code] ?? GENERIC_AUTH_ERROR;
}

/**
 * Códigos que, no cadastro, indicam conta já existente. Tratados como sucesso para não revelar
 * quais e-mails estão cadastrados.
 */
export function isExistingAccountError(code: string | undefined | null): boolean {
  return code === "user_already_exists" || code === "email_exists";
}
