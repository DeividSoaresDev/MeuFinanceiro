// API pública do módulo auth. Outros módulos, as rotas em src/app e o src/proxy.ts importam
// SOMENTE daqui (`@/modules/auth`); arquivos internos são privados do módulo.

// Sessão no servidor
export { getOptionalUser, requireUser } from "./application/require-user";
export type { SessionUser } from "./application/require-user";
export { confirmAuthLink } from "./application/confirm-auth-link";

// Regras de rota (proxy) e redirecionamento seguro
export {
  AUTH_CONFIRM_PATH,
  FORGOT_PASSWORD_PATH,
  HOME_PATH,
  RESET_PASSWORD_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  decideRouteAccess,
  routeAccess,
} from "./domain/route-access";
export type { ProxyDecision, RouteAccess } from "./domain/route-access";
export { safeRedirectPath } from "./domain/safe-redirect";
export { LINK_INVALID } from "./domain/auth-errors";

// Telas
export { ForgotPasswordForm } from "./ui/forgot-password-form";
export { ResetPasswordForm } from "./ui/reset-password-form";
export { SignInForm } from "./ui/sign-in-form";
export { SignOutButton } from "./ui/sign-out-button";
export { SignUpForm } from "./ui/sign-up-form";
