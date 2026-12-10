// Única porta do módulo para o Supabase Auth. Devolve só códigos de erro (nunca mensagens do
// provedor) e nunca registra em log dados do usuário (e-mail, senha, tokens).
import type { EmailOtpType } from "@supabase/supabase-js";

import { MissingSupabaseEnvError } from "@/shared/lib/supabase/env";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

/** Código de erro do Supabase Auth, ou um dos nossos: `not_configured`, `unexpected`. */
export type AuthErrorCode = string;
export type AuthOutcome = { errorCode: AuthErrorCode | null };

function errorCodeOf(error: { code?: string | undefined } | null): AuthErrorCode | null {
  if (!error) return null;
  return error.code ?? "unexpected";
}

/** Executa uma chamada ao Auth convertendo falhas inesperadas (rede, configuração) em códigos. */
async function guarded<T extends AuthOutcome>(
  fallback: Omit<T, "errorCode">,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    const errorCode = error instanceof MissingSupabaseEnvError ? "not_configured" : "unexpected";
    return { ...fallback, errorCode } as T;
  }
}

export function signInWithPassword(email: string, password: string): Promise<AuthOutcome> {
  return guarded({}, async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { errorCode: errorCodeOf(error) };
  });
}

export function signUpWithPassword(input: {
  email: string;
  password: string;
  displayName: string | undefined;
  emailRedirectTo: string;
}): Promise<AuthOutcome & { hasSession: boolean }> {
  return guarded({ hasSession: false }, async () => {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: input.emailRedirectTo,
        // Lido pelo trigger private.handle_new_user para criar o perfil.
        data: input.displayName ? { display_name: input.displayName } : {},
      },
    });
    return { errorCode: errorCodeOf(error), hasSession: Boolean(data.session) };
  });
}

export function sendPasswordResetEmail(email: string, redirectTo: string): Promise<AuthOutcome> {
  return guarded({}, async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    return { errorCode: errorCodeOf(error) };
  });
}

export function updatePassword(password: string): Promise<AuthOutcome> {
  return guarded({}, async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({ password });
    return { errorCode: errorCodeOf(error) };
  });
}

export function verifyEmailLink(tokenHash: string, type: EmailOtpType): Promise<AuthOutcome> {
  return guarded({}, async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    return { errorCode: errorCodeOf(error) };
  });
}

export function exchangeAuthCode(code: string): Promise<AuthOutcome> {
  return guarded({}, async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return { errorCode: errorCodeOf(error) };
  });
}

/** Encerra a sessão deste navegador (as de outros dispositivos continuam). */
export function signOut(): Promise<AuthOutcome> {
  return guarded({}, async () => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    return { errorCode: errorCodeOf(error) };
  });
}
