// Barreira de autenticação no servidor ("Data Access Layer"). Toda página da área logada e toda
// Server Action que lê ou grava dados do usuário chama requireUser() antes de qualquer outra
// coisa. O proxy só redireciona de forma otimista; esta é a checagem que vale — e a RLS no banco
// continua sendo a última linha de defesa.
import { redirect } from "next/navigation";

import { SIGN_IN_PATH } from "../domain/route-access";
import { getSessionUser, type SessionUser } from "../infrastructure/session";

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(SIGN_IN_PATH);
  return user;
}

/** Usuário atual sem exigir login (ex.: páginas públicas que mudam com a sessão). */
export async function getOptionalUser(): Promise<SessionUser | null> {
  return getSessionUser();
}

export type { SessionUser };
