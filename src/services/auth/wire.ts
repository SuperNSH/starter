import { appError, type AppError } from "../error";
import { decode, SecretString } from "./pkce";
import { type AuthUser, type ProviderId, tokenSet, type TokenSet } from "./token";

export interface Endpoints {
  readonly authorize: string;
  readonly token: string;
  readonly userinfo: string | null;
  readonly revoke: string | null;
}

export function discoveryUrl(issuer: string): string {
  return `${issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function parseDiscovery(body: Uint8Array, issuer: string): Endpoints {
  let doc: Record<string, unknown>;
  try {
    doc = record(JSON.parse(new TextDecoder().decode(body)));
  } catch (error) {
    throw appError("discovery", "The provider's configuration could not be read").withDetail(String(error));
  }
  const docIssuer = text(doc.issuer) ?? "";
  const authorization = text(doc.authorization_endpoint);
  const token = text(doc.token_endpoint);
  if (docIssuer.replace(/\/+$/, "") !== issuer.replace(/\/+$/, "")) {
    throw appError("discovery", "The provider's configuration names another issuer").withDetail(docIssuer);
  }
  if (!authorization || !token) {
    throw appError("discovery", "The provider's configuration could not be read").withDetail("no endpoints");
  }
  return { authorize: authorization, token, userinfo: text(doc.userinfo_endpoint), revoke: text(doc.revocation_endpoint) };
}

export function form(pairs: readonly (readonly [string, string])[]): Uint8Array {
  const params = new URLSearchParams();
  for (const [name, value] of pairs) params.append(name, value);
  return new TextEncoder().encode(params.toString());
}

function param(url: URL, name: string): string | null {
  return url.searchParams.get(name);
}

export function parseCallback(url: string, redirectUri: string, state: SecretString): SecretString {
  const invalid = () => appError("invalid", "The sign-in page answered with an unusable link");
  let parsed: URL;
  let expected: URL;
  try {
    parsed = new URL(url);
    expected = new URL(redirectUri);
  } catch {
    throw invalid();
  }
  if (parsed.protocol !== expected.protocol || parsed.host !== expected.host || parsed.pathname !== expected.pathname) {
    throw invalid();
  }
  if (param(parsed, "state") !== state.expose()) {
    throw appError("state_mismatch", "The sign-in answer does not match the request");
  }
  const error = param(parsed, "error");
  if (error !== null) {
    throw appError("denied", param(parsed, "error_description") ?? error).withDetail(error);
  }
  const code = param(parsed, "code");
  if (code === null || code === "") throw invalid();
  return new SecretString(code);
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export function parseToken(body: Uint8Array, provider: ProviderId, now: number): TokenSet {
  let response: TokenResponse;
  try {
    response = record(JSON.parse(new TextDecoder().decode(body))) as TokenResponse;
  } catch (error) {
    throw appError("token", "The provider's answer could not be read").withDetail(String(error));
  }
  if (typeof response.error === "string") {
    const code = response.error === "invalid_grant" ? "expired" : "denied";
    throw appError(code, response.error_description ?? response.error).withDetail(response.error);
  }
  const access = response.access_token;
  if (typeof access !== "string") throw appError("token", "The provider sent no access token");
  const expiresIn = typeof response.expires_in === "number" ? response.expires_in : null;
  return tokenSet(
    provider,
    access,
    typeof response.refresh_token === "string" ? response.refresh_token : null,
    typeof response.id_token === "string" ? response.id_token : null,
    expiresIn === null ? null : now + expiresIn,
  );
}

function claim(json: Record<string, unknown>, key: string): string | null {
  const value = json[key];
  if (typeof value === "string") return value === "" ? null : value;
  if (typeof value === "number") return String(value);
  return null;
}

export function userFromClaims(json: Record<string, unknown>): AuthUser | null {
  const id = claim(json, "sub") ?? claim(json, "id");
  if (id === null) return null;
  const email = claim(json, "email") ?? "";
  const displayName = claim(json, "name") ?? claim(json, "login") ?? (email === "" ? id : email);
  return { id, email, displayName };
}

export function parseUser(body: Uint8Array): AuthUser {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(body));
  } catch (error) {
    throw appError("userinfo", "The provider's user could not be read").withDetail(String(error));
  }
  const user = userFromClaims(record(json));
  if (!user) throw appError("userinfo", "The provider named no user");
  return user;
}

export function parseIdToken(jwt: string): AuthUser | null {
  const claims = jwt.split(".")[1];
  if (!claims) return null;
  try {
    return userFromClaims(record(JSON.parse(new TextDecoder().decode(new Uint8Array(decode(claims.replace(/=+$/, "")))))));
  } catch {
    return null;
  }
}

export function refused(status: number, what: string): AppError {
  return appError(status === 401 ? "expired" : "network", `The provider refused the ${what}`).withDetail(`HTTP ${status}`);
}
