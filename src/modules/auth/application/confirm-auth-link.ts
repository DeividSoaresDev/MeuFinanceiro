// Processa o link recebido por e-mail (confirmação de cadastro, recuperação de senha) e decide
// para onde levar o usuário. Chamado pelo Route Handler /auth/confirmar.
import { HOME_PATH, RESET_PASSWORD_PATH, SIGN_IN_PATH } from "../domain/route-access";
import { safeRedirectPath } from "../domain/safe-redirect";
import * as auth from "../infrastructure/auth-gateway";
import { authLinkSchema } from "../schemas";

export const INVALID_LINK_PATH = `${SIGN_IN_PATH}?erro=link-invalido`;

/** Valida o link, cria a sessão e devolve o caminho interno de destino. */
export async function confirmAuthLink(searchParams: URLSearchParams): Promise<string> {
  const parsed = authLinkSchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) return INVALID_LINK_PATH;
  const params = parsed.data;

  if ("token_hash" in params) {
    const { errorCode } = await auth.verifyEmailLink(params.token_hash, params.type);
    if (errorCode) return INVALID_LINK_PATH;
    const fallback = params.type === "recovery" ? RESET_PASSWORD_PATH : HOME_PATH;
    return safeRedirectPath(params.next, fallback);
  }

  const { errorCode } = await auth.exchangeAuthCode(params.code);
  if (errorCode) return INVALID_LINK_PATH;
  return safeRedirectPath(params.next, HOME_PATH);
}
