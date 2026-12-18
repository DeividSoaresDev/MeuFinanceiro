// Limite de tentativas das ações públicas de autenticação (login, cadastro, recuperação).
//
// Por quê: as chamadas ao Supabase Auth saem do servidor, então o limite por IP do Supabase vê o
// IP do servidor, compartilhado por todos. Sem este limite, um único visitante poderia esgotar a
// cota de todos (e tentar senhas em série). Aqui o limite é por IP do visitante e, no login e na
// recuperação, também por e-mail (protege uma conta contra tentativas vindas de vários IPs).
//
// Onde fica: memória do processo do servidor. Na Vercel cada instância tem o seu contador, então
// o limite é aproximado (um atacante distribuído entre instâncias tem um pouco mais de folga). O
// limite do próprio Supabase Auth continua valendo por trás. Um limite global exigiria um
// armazenamento compartilhado (ex.: Redis), fora do plano gratuito atual.
import { headers } from "next/headers";

import { AttemptLimiter, type LimitCheck } from "@/shared/lib/attempt-limiter";
import { clientIpFrom } from "../domain/client-ip";

const MINUTE = 60_000;

const limiters = {
  // Login: toda tentativa conta por IP; por e-mail, só as falhas (o acerto zera).
  signInIp: new AttemptLimiter({ max: 30, windowMs: 15 * MINUTE }),
  signInEmail: new AttemptLimiter({ max: 8, windowMs: 15 * MINUTE }),
  signUpIp: new AttemptLimiter({ max: 5, windowMs: 60 * MINUTE }),
  resetIp: new AttemptLimiter({ max: 5, windowMs: 60 * MINUTE }),
  resetEmail: new AttemptLimiter({ max: 3, windowMs: 60 * MINUTE }),
};

const emailKey = (email: string) => email.trim().toLowerCase();

async function ipKey(): Promise<string> {
  return clientIpFrom(await headers());
}

const firstBlocked = (...checks: LimitCheck[]) => checks.find((c) => !c.allowed) ?? null;

/** Antes do login. `false` = bloqueado. */
export async function allowSignInAttempt(email: string, now = Date.now()): Promise<boolean> {
  const ip = await ipKey();
  const blocked = firstBlocked(
    limiters.signInEmail.check(emailKey(email), now),
    limiters.signInIp.check(ip, now),
  );
  if (blocked) return false;
  limiters.signInIp.record(ip, now);
  return true;
}

/** Depois do login: falha conta para o e-mail; acerto zera as falhas dele. */
export function recordSignInResult(email: string, succeeded: boolean, now = Date.now()): void {
  if (succeeded) limiters.signInEmail.reset(emailKey(email));
  else limiters.signInEmail.record(emailKey(email), now);
}

export async function allowSignUpAttempt(now = Date.now()): Promise<boolean> {
  return limiters.signUpIp.consume(await ipKey(), now).allowed;
}

export async function allowPasswordResetAttempt(email: string, now = Date.now()): Promise<boolean> {
  const ip = await ipKey();
  const key = emailKey(email);
  const blocked = firstBlocked(
    limiters.resetEmail.check(key, now),
    limiters.resetIp.check(ip, now),
  );
  if (blocked) return false;
  limiters.resetIp.record(ip, now);
  limiters.resetEmail.record(key, now);
  return true;
}
