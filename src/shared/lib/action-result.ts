// Resultado padronizado das Server Actions de formulário (todos os módulos).
import { z } from "zod";

export type FieldErrors = Record<string, string>;

export type ActionResult =
  { ok: true; message?: string } | { ok: false; formError?: string; fieldErrors?: FieldErrors };

/** Converte um erro do Zod em mensagens por campo (a primeira de cada campo). */
export function validationFailure(error: z.ZodError): ActionResult {
  const fieldErrors: FieldErrors = {};
  for (const [field, messages] of Object.entries(z.flattenError(error).fieldErrors)) {
    const first = (messages as string[] | undefined)?.[0];
    if (first) fieldErrors[field] = first;
  }
  return { ok: false, fieldErrors, formError: "Corrija os campos destacados." };
}

/** Falha do formulário inteiro, com mensagem para a pessoa. */
export function formFailure(formError: string, fieldErrors?: FieldErrors): ActionResult {
  return fieldErrors ? { ok: false, formError, fieldErrors } : { ok: false, formError };
}
