"use server";

// Server Actions de autenticação. São endpoints públicos: toda entrada é validada com Zod aqui,
// mesmo já validada no navegador. Ordem: validar → (autorizar) → chamar o Auth → redirecionar.
// `redirect()` fica FORA de try/catch (lança um erro de controle do Next).
import { redirect } from "next/navigation";

import { validationFailure, type ActionResult } from "@/shared/lib/action-result";

import { authErrorMessage, isExistingAccountError, RATE_LIMITED } from "../domain/auth-errors";
import {
  AUTH_CONFIRM_PATH,
  HOME_PATH,
  RESET_PASSWORD_PATH,
  SIGN_IN_PATH,
} from "../domain/route-access";
import { safeRedirectPath } from "../domain/safe-redirect";
import * as auth from "../infrastructure/auth-gateway";
import {
  passwordResetRequestSchema,
  passwordUpdateSchema,
  signInSchema,
  signUpSchema,
} from "../schemas";

import {
  allowPasswordResetAttempt,
  allowSignInAttempt,
  allowSignUpAttempt,
  recordSignInResult,
} from "./auth-throttle";
import { requestOrigin } from "./request-origin";
import { requireUser } from "./require-user";

/** Mensagens neutras: servem tanto para e-mail cadastrado quanto não cadastrado. */
const SIGN_UP_SENT =
  "Se for possível concluir o cadastro, você receberá um e-mail com o link de confirmação. " +
  "Abra o link para ativar a conta.";
const RESET_SENT =
  "Se houver uma conta com este e-mail, você receberá um link para escolher uma nova senha.";

export async function signInAction(input: unknown): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  if (!(await allowSignInAttempt(parsed.data.email))) return { ok: false, formError: RATE_LIMITED };

  const { errorCode } = await auth.signInWithPassword(parsed.data.email, parsed.data.password);
  recordSignInResult(parsed.data.email, !errorCode);
  if (errorCode) return { ok: false, formError: authErrorMessage(errorCode) };

  redirect(safeRedirectPath(parsed.data.next, HOME_PATH));
}

export async function signUpAction(input: unknown): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  if (!(await allowSignUpAttempt())) return { ok: false, formError: RATE_LIMITED };

  const origin = await requestOrigin();
  const { errorCode, hasSession } = await auth.signUpWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
    displayName: parsed.data.displayName,
    emailRedirectTo: `${origin}${AUTH_CONFIRM_PATH}`,
  });

  if (errorCode && !isExistingAccountError(errorCode)) {
    return { ok: false, formError: authErrorMessage(errorCode) };
  }
  // Só acontece se a confirmação de e-mail estiver desligada no projeto.
  if (hasSession) redirect(HOME_PATH);
  return { ok: true, message: SIGN_UP_SENT };
}

export async function requestPasswordResetAction(input: unknown): Promise<ActionResult> {
  const parsed = passwordResetRequestSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  // O aviso de limite não revela se o e-mail existe: vale para qualquer e-mail.
  if (!(await allowPasswordResetAttempt(parsed.data.email))) {
    return { ok: false, formError: RATE_LIMITED };
  }

  const origin = await requestOrigin();
  const next = encodeURIComponent(RESET_PASSWORD_PATH);
  const { errorCode } = await auth.sendPasswordResetEmail(
    parsed.data.email,
    `${origin}${AUTH_CONFIRM_PATH}?next=${next}`,
  );

  // Limite de envio e falta de configuração podem ser informados: não revelam se o e-mail existe.
  if (errorCode === "over_email_send_rate_limit" || errorCode === "over_request_rate_limit") {
    return { ok: false, formError: RATE_LIMITED };
  }
  if (errorCode === "not_configured") return { ok: false, formError: authErrorMessage(errorCode) };
  return { ok: true, message: RESET_SENT };
}

export async function updatePasswordAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  const parsed = passwordUpdateSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const { errorCode } = await auth.updatePassword(parsed.data.password);
  if (errorCode) return { ok: false, formError: authErrorMessage(errorCode) };

  redirect(`${HOME_PATH}?senha=alterada`);
}

export async function signOutAction(): Promise<void> {
  await auth.signOut();
  redirect(SIGN_IN_PATH);
}
