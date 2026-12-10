// Schemas de autenticação. O MESMO schema valida o formulário no navegador (React Hook Form) e a
// entrada da Server Action no servidor — a validação do cliente é só conveniência.
import { z } from "zod";

/** Mínimo exigido também pelo Supabase Auth (supabase/config.jsonc: minimum_password_length). */
export const PASSWORD_MIN_LENGTH = 10;
/** O bcrypt usado pelo Supabase Auth considera no máximo 72 bytes da senha. */
export const PASSWORD_MAX_BYTES = 72;
export const DISPLAY_NAME_MAX_LENGTH = 80;

const utf8Length = (value: string) => new TextEncoder().encode(value).length;

const email = z
  .string({ error: "Informe o e-mail." })
  .trim()
  .min(1, { error: "Informe o e-mail." })
  .max(254, { error: "E-mail longo demais." })
  .pipe(z.email({ error: "E-mail inválido." }))
  .transform((value) => value.toLowerCase());

/** Senha nova: aplica a política. (No login, só se exige que não esteja vazia.) */
const newPassword = z
  .string({ error: "Informe a senha." })
  .min(PASSWORD_MIN_LENGTH, { error: `Use pelo menos ${PASSWORD_MIN_LENGTH} caracteres.` })
  .refine((value) => utf8Length(value) <= PASSWORD_MAX_BYTES, {
    error: "Senha longa demais (máximo de 72 bytes).",
  })
  .refine((value) => value.trim().length > 0, { error: "A senha não pode ser só espaços." });

const passwordConfirmation = z.string({ error: "Repita a senha." });

/** Mensagem do campo de confirmação quando difere da senha. */
const PASSWORDS_DIFFER = "As senhas não conferem.";

export const signInSchema = z.object({
  email,
  password: z
    .string({ error: "Informe a senha." })
    .min(1, { error: "Informe a senha." })
    .max(1024, { error: "Senha longa demais." }),
  next: z.string().max(2048).optional(),
});
export type SignInInput = z.input<typeof signInSchema>;

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .max(DISPLAY_NAME_MAX_LENGTH, {
        error: `Use no máximo ${DISPLAY_NAME_MAX_LENGTH} caracteres.`,
      })
      .optional()
      .transform((value) => (value ? value : undefined)),
    email,
    password: newPassword,
    passwordConfirmation,
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    error: PASSWORDS_DIFFER,
    path: ["passwordConfirmation"],
  });
export type SignUpInput = z.input<typeof signUpSchema>;

export const passwordResetRequestSchema = z.object({ email });
export type PasswordResetRequestInput = z.input<typeof passwordResetRequestSchema>;

export const passwordUpdateSchema = z
  .object({ password: newPassword, passwordConfirmation })
  .refine((data) => data.password === data.passwordConfirmation, {
    error: PASSWORDS_DIFFER,
    path: ["passwordConfirmation"],
  });
export type PasswordUpdateInput = z.input<typeof passwordUpdateSchema>;

/** Parâmetros do link recebido por e-mail (/auth/confirmar). */
export const authLinkSchema = z.union([
  z.object({
    token_hash: z.string().min(1).max(512),
    type: z.enum(["email", "signup", "recovery", "email_change", "invite", "magiclink"]),
    next: z.string().max(2048).optional(),
  }),
  z.object({
    code: z.string().min(1).max(512),
    next: z.string().max(2048).optional(),
  }),
]);
export type AuthLinkParams = z.output<typeof authLinkSchema>;
