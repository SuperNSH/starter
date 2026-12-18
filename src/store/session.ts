import { signal, untracked } from "nsh";
import { OAuth2 } from "nsh-oauth2";
import { track } from "../services/analytics";
import {
  type AuthUser,
  type Grant,
  type AuthProvider,
  type Launch,
  type OAuthProvider,
  type ProviderId,
  REFRESH_MARGIN_SECS,
  SecretString,
  type TokenSet,
  expired,
  needsRefresh,
  oauthProvider,
  provider as authProvider,
  tokenSetFromJson,
  tokenSetToJson,
} from "../services/auth";
import { appError, type AppError } from "../services/error";
import { logWarn } from "../services/logging";
import * as secrets from "../services/secrets";
import { nowMs } from "../services/time";
import * as config from "./config";
import { reportError } from "./errors";

export const TOKENS_KEY = "session.tokens";

const RETRY_SECS = 30;

export interface Account {
  readonly user: AuthUser;
  readonly provider: ProviderId;
  readonly expiresAt: number | null;
}

export type SessionState =
  | { readonly kind: "signedOut" }
  | { readonly kind: "signingIn"; readonly provider: ProviderId }
  | { readonly kind: "signedIn"; readonly account: Account }
  | { readonly kind: "refreshing"; readonly account: Account }
  | { readonly kind: "error"; readonly error: AppError };

const SIGNED_OUT: SessionState = { kind: "signedOut" };

const state = signal<SessionState>(SIGNED_OUT);
const timer = signal(0);

export function sessionState(): SessionState {
  return state();
}

export function account(): Account | null {
  const current = state();
  return current.kind === "signedIn" || current.kind === "refreshing" ? current.account : null;
}

export function user(): AuthUser | null {
  return account()?.user ?? null;
}

export function signingIn(): ProviderId | null {
  const current = untracked(state);
  return current.kind === "signingIn" ? current.provider : null;
}

function now(): number {
  return Math.floor(nowMs() / 1000);
}

export function signIn(email: string, password: string): Promise<AuthUser> {
  return passwordFlow({ kind: "password", email, password: new SecretString(password) });
}

export function signUp(email: string, password: string): Promise<AuthUser> {
  return passwordFlow({ kind: "signUp", email, password: new SecretString(password) });
}

async function passwordFlow(grant: Grant): Promise<AuthUser> {
  set({ kind: "signingIn", provider: "email" });
  const provider = authProvider("email");
  try {
    const tokens = await provider.signIn(grant, now());
    return await finish(provider, tokens);
  } catch (error) {
    set(SIGNED_OUT);
    throw error;
  }
}

export function signInWith(id: ProviderId): void {
  void browserFlow(id).catch(() => undefined);
}

async function browserFlow(id: ProviderId): Promise<AuthUser> {
  set({ kind: "signingIn", provider: id });
  try {
    const provider = oauthProvider(id);
    const launch = await provider.launch();
    const callback = await openSession(launch);
    if (signingIn() !== id) throw cancelled();
    const tokens = await provider.signIn(launch.accept(callback), now());
    return await finish(provider, tokens);
  } catch (error) {
    const failure = error as AppError;
    if (failure.code === "cancelled") set(SIGNED_OUT);
    else set({ kind: "error", error: failure });
    throw error;
  }
}

function cancelled(): AppError {
  return appError("cancelled", "Sign-in cancelled");
}

async function openSession(launch: Launch): Promise<string> {
  let url: string | null;
  try {
    url = await OAuth2.openAuthSession({ url: launch.url, callbackScheme: launch.callbackScheme });
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    const mapped = code === "ERR_FEATURE_UNAVAILABLE_ON_PLATFORM" ? "unavailable" : code === "ERR_ACCESS_DENIED" ? "not_granted" : "browser";
    throw appError(mapped, (error as Error).message);
  }
  if (url === null) throw cancelled();
  return url;
}

function set(next: SessionState): void {
  state.set(next);
}

async function finish(provider: AuthProvider, tokens: TokenSet): Promise<AuthUser> {
  const user = await provider.currentUser(tokens, now());
  await secrets.write(TOKENS_KEY, tokenSetToJson(tokens));
  signedIn({ user, provider: provider.id, expiresAt: tokens.expiresAt });
  remember(true);
  return user;
}

function signedIn(next: Account): void {
  track("sign_in", { provider: next.provider });
  const expiresAt = next.expiresAt;
  set({ kind: "signedIn", account: next });
  if (expiresAt !== null) refreshAt(expiresAt - REFRESH_MARGIN_SECS);
}

function refreshAt(when: number): void {
  const generation = untracked(timer) + 1;
  timer.set(generation);
  setTimeout(() => {
    if (untracked(timer) === generation) void refresh().catch(() => undefined);
  }, Math.max(0, when - now()) * 1000);
}

async function refresh(): Promise<void> {
  const current = untracked(account);
  if (!current || untracked(state).kind !== "signedIn") return;
  set({ kind: "refreshing", account: current });
  try {
    const tokens = await refreshed(current.provider);
    signedIn({ ...current, expiresAt: tokens.expiresAt });
  } catch (error) {
    const failure = error as AppError;
    if (failure.code === "expired") {
      void forgetTokens();
      remember(false);
      set({ kind: "error", error: failure });
    } else {
      reportError(failure);
      set({ kind: "signedIn", account: current });
      refreshAt(now() + RETRY_SECS);
    }
  }
}

async function refreshed(id: ProviderId): Promise<TokenSet> {
  const tokens = await storedTokens();
  if (!tokens) throw expired("The session's tokens are gone");
  const fresh = await authProvider(id).refresh(tokens, now());
  await secrets.write(TOKENS_KEY, tokenSetToJson(fresh));
  return fresh;
}

export async function storedTokens(): Promise<TokenSet | null> {
  const raw = await secrets.read(TOKENS_KEY);
  return raw === null ? null : tokenSetFromJson(raw);
}

export function signOut(): void {
  timer.update((generation) => generation + 1);
  if (signingIn() !== null) void OAuth2.closeAuthSession().catch(() => undefined);
  set(SIGNED_OUT);
  remember(false);
  void forgetTokens();
}

export function pauseRefresh(): void {
  timer.update((generation) => generation + 1);
}

async function forgetTokens(): Promise<void> {
  let tokens: TokenSet | null;
  try {
    tokens = await storedTokens();
    await secrets.write(TOKENS_KEY, null);
  } catch (error) {
    reportError(error as AppError);
    return;
  }
  if (!tokens) return;
  try {
    await authProvider(tokens.provider).revoke(tokens);
  } catch (error) {
    logWarn(`revoke failed: ${String(error)}`);
  }
}

export function restore(): void {
  if (!config.peek().rememberSession) return;
  void (async () => {
    try {
      const next = await resumed();
      if (next) signedIn(next);
      else remember(false);
    } catch (error) {
      const failure = error as AppError;
      if (failure.code !== "expired") reportError(failure);
      remember(false);
    }
  })();
}

async function resumed(): Promise<Account | null> {
  const stored = await storedTokens();
  if (!stored) return null;
  let tokens = stored;
  const provider = authProvider(tokens.provider);
  if (needsRefresh(tokens, now(), REFRESH_MARGIN_SECS)) {
    tokens = await provider.refresh(tokens, now());
    await secrets.write(TOKENS_KEY, tokenSetToJson(tokens));
  }
  const user = await provider.currentUser(tokens, now());
  return { user, provider: provider.id, expiresAt: tokens.expiresAt };
}

function remember(on: boolean): void {
  const stored = config.peek();
  if (stored.rememberSession !== on) config.save({ ...stored, rememberSession: on });
}
