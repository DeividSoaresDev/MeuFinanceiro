// API pública do módulo auth. Outros módulos, as rotas em src/app e o src/proxy.ts importam
// SOMENTE daqui (`@/modules/auth`); arquivos internos são privados do módulo.
export { getOptionalUser, requireUser } from "./application/require-user";
export type { SessionUser } from "./application/require-user";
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
