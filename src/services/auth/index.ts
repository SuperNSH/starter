import { emailProvider } from "./email";
import { type Launch, type OAuthProvider, provider as oauthProvider } from "./oauth";
import type { AuthProvider, ProviderId } from "./token";

export * from "./client";
export * from "./config";
export { CALLBACK_SCHEME, REDIRECT_URI, type Launch, type OAuthProvider, provider as oauthProvider } from "./oauth";
export { ACCOUNTS_KEY, ACCESS_TTL_SECS, DEMO_EMAIL, DEMO_PASSWORD, type EmailProvider, emailProvider } from "./email";
export { type Pkce, SecretString, encode, generatePkce, pkceFromVerifier, state } from "./pkce";
export {
  type AuthProvider,
  type AuthUser,
  type Grant,
  type ProviderId,
  SOCIAL,
  type TokenSet,
  expired,
  fromJson as tokenSetFromJson,
  needsRefresh,
  toJson as tokenSetToJson,
  tokenSet,
} from "./token";
export { type Endpoints, discoveryUrl, form, parseCallback, parseDiscovery, parseIdToken, parseToken, parseUser, userFromClaims } from "./wire";

export const REFRESH_MARGIN_SECS = 60;

const email: AuthProvider = emailProvider();

export function provider(id: ProviderId): AuthProvider {
  return id === "email" ? email : oauthProvider(id);
}
