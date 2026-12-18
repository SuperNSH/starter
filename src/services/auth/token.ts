import { type AppError, appError } from "../error";
import { SecretString } from "./pkce";

export type ProviderId = "email" | "google" | "github" | "oidc";

export const SOCIAL: readonly ProviderId[] = ["google", "github", "oidc"];

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

export type Grant =
  | { readonly kind: "password"; readonly email: string; readonly password: SecretString }
  | { readonly kind: "signUp"; readonly email: string; readonly password: SecretString }
  | { readonly kind: "code"; readonly code: SecretString; readonly verifier: SecretString };

export interface TokenSet {
  readonly provider: ProviderId;
  readonly access: SecretString;
  readonly refresh: SecretString | null;
  readonly idToken: SecretString | null;
  readonly expiresAt: number | null;
}

interface Stored {
  provider: ProviderId;
  access: string;
  refresh: string | null;
  id_token?: string | null;
  expires_at: number | null;
}

export function tokenSet(provider: ProviderId, access: string, refresh: string | null, idToken: string | null, expiresAt: number | null): TokenSet {
  return {
    provider,
    access: new SecretString(access),
    refresh: refresh === null ? null : new SecretString(refresh),
    idToken: idToken === null ? null : new SecretString(idToken),
    expiresAt,
  };
}

export function needsRefresh(tokens: TokenSet, now: number, margin: number): boolean {
  return tokens.expiresAt !== null && now + margin >= tokens.expiresAt;
}

export function toJson(tokens: TokenSet): string {
  const stored: Stored = {
    provider: tokens.provider,
    access: tokens.access.expose(),
    refresh: tokens.refresh?.expose() ?? null,
    id_token: tokens.idToken?.expose() ?? null,
    expires_at: tokens.expiresAt,
  };
  return JSON.stringify(stored);
}

export function fromJson(raw: string): TokenSet | null {
  let stored: Partial<Stored>;
  try {
    stored = JSON.parse(raw) as Partial<Stored>;
  } catch {
    return null;
  }
  const providers: readonly string[] = ["email", "google", "github", "oidc"];
  if (typeof stored.provider !== "string" || !providers.includes(stored.provider)) return null;
  if (typeof stored.access !== "string") return null;
  if (stored.refresh !== null && stored.refresh !== undefined && typeof stored.refresh !== "string") return null;
  if (stored.id_token !== null && stored.id_token !== undefined && typeof stored.id_token !== "string") return null;
  if (stored.expires_at !== null && stored.expires_at !== undefined && typeof stored.expires_at !== "number") return null;
  return tokenSet(
    stored.provider as ProviderId,
    stored.access,
    stored.refresh ?? null,
    stored.id_token ?? null,
    stored.expires_at ?? null,
  );
}

export interface AuthProvider {
  readonly id: ProviderId;
  signIn(grant: Grant, now: number): Promise<TokenSet>;
  refresh(tokens: TokenSet, now: number): Promise<TokenSet>;
  revoke(tokens: TokenSet): Promise<void>;
  currentUser(tokens: TokenSet, now: number): Promise<AuthUser>;
}

export function expired(message = "The session has ended; sign in again"): AppError {
  return appError("expired", message);
}
