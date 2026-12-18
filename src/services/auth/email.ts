import { decode, encode, randomBytes, sha256 } from "./pkce";
import { appError } from "../error";
import * as secrets from "../secrets";
import { emailError, passwordError } from "../validation";
import { type AuthProvider, type AuthUser, type Grant, type TokenSet, expired, tokenSet } from "./token";

export const ACCOUNTS_KEY = "auth.demo";

export const ACCESS_TTL_SECS = 15 * 60;

const REFRESH_TTL_SECS = 30 * 24 * 60 * 60;

export const DEMO_EMAIL = "ada@example.com";
export const DEMO_PASSWORD = "hunter22";

const MAX_REVOKED = 64;
const HASH_PREFIX = "v2";
const ITERATIONS = 100_000;

interface Account {
  readonly id: string;
  readonly hash: string;
}

export interface Accounts {
  readonly key: string;
  readonly users: Readonly<Record<string, Account>>;
  readonly revoked: readonly string[];
  readonly sessions: number;
}

let cached: Accounts | null = null;

export class EmailProvider implements AuthProvider {
  readonly id = "email" as const;

  async signIn(grant: Grant, now: number): Promise<TokenSet> {
    if (grant.kind === "password") return signInPassword(grant.email, grant.password.expose(), now);
    if (grant.kind === "signUp") return signUp(grant.email, grant.password.expose(), now);
    throw appError("unsupported", "Email accounts take a password");
  }

  async refresh(tokens: TokenSet, now: number): Promise<TokenSet> {
    const book = await accounts();
    const refresh = tokens.refresh;
    if (!refresh) throw expired();
    const user = check(book, refresh.expose(), "refresh", now);
    if (user === null) throw expired();
    if (!Object.values(book.users).some((account) => account.id === userOf(user))) throw expired();
    return issue(book, user, now, refresh);
  }

  async revoke(tokens: TokenSet): Promise<void> {
    const signatures = [tokens.access, tokens.refresh]
      .filter((token): token is NonNullable<typeof token> => token !== null)
      .map((token) => token.expose().split(".").pop() ?? "");
    await update((accounts) => ({ ...accounts, revoked: [...accounts.revoked, ...signatures].slice(-MAX_REVOKED) }));
  }

  async currentUser(tokens: TokenSet, now: number): Promise<AuthUser> {
    const book = await accounts();
    const subject = check(book, tokens.access.expose(), "access", now);
    if (subject === null) throw expired();
    const user = userOf(subject);
    const entry = Object.entries(book.users).find(([, account]) => account.id === user);
    if (!entry) throw expired();
    const [email] = entry;
    return { id: user, email, displayName: email.split("@")[0] ?? email };
  }
}

export function emailProvider(): AuthProvider {
  return new EmailProvider();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await pbkdf2(password, salt);
  return `${HASH_PREFIX}$${ITERATIONS}$${encode(salt)}$${encode(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== HASH_PREFIX) return false;
  const [, iterations, salt, expected] = parts;
  const actual = await pbkdf2(password, new Uint8Array(decode(salt)), Number(iterations));
  const wanted = new Uint8Array(decode(expected));
  return actual.length === wanted.length && constantTimeEq(actual, wanted);
}

async function pbkdf2(password: string, salt: Uint8Array, iterations = ITERATIONS): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return new Uint8Array(bits);
}

function constantTimeEq(a: Uint8Array, b: Uint8Array): boolean {
  let diff = 0;
  for (let at = 0; at < a.length; at += 1) diff |= a[at] ^ b[at];
  return diff === 0;
}

export function mac(key: string, payload: string): string {
  return encode(sha256(`${key}|${payload}`));
}

export function sign(key: string, kind: string, user: string, expires: number): string {
  const payload = `demo-${kind}.${user}.${expires}`;
  return `${payload}.${mac(key, payload)}`;
}

export function check(accounts: Accounts, token: string, kind: string, now: number): string | null {
  const dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const prefix = `demo-${kind}.`;
  if (!payload.startsWith(prefix)) return null;
  const rest = payload.slice(prefix.length);
  const split = rest.lastIndexOf(".");
  const user = rest.slice(0, split);
  const expires = Number(rest.slice(split + 1));
  const good =
    constantTimeEq(new TextEncoder().encode(mac(accounts.key, payload)), new TextEncoder().encode(signature)) &&
    now < expires &&
    !accounts.revoked.includes(signature);
  return good ? user : null;
}

function issue(accounts: Accounts, user: string, now: number, refresh: TokenSet["refresh"]): TokenSet {
  const expires = now + ACCESS_TTL_SECS;
  return tokenSet(
    "email",
    sign(accounts.key, "access", user, expires),
    refresh?.expose() ?? sign(accounts.key, "refresh", user, now + REFRESH_TTL_SECS),
    null,
    expires,
  );
}

export function userOf(subject: string): string {
  return subject.split("~")[0] ?? subject;
}

async function begin(user: string, now: number): Promise<TokenSet> {
  let session = 0;
  await update((accounts) => {
    session = accounts.sessions + 1;
    return { ...accounts, sessions: session };
  });
  return issue(await accounts(), `${user}~${session}`, now, null);
}

async function accounts(): Promise<Accounts> {
  if (cached) return cached;
  const stored = await secrets.read(ACCOUNTS_KEY);
  const loaded = stored === null ? null : parseAccounts(stored);
  if (loaded) {
    cached = await reseatedDemo(loaded);
    return cached;
  }
  const fresh: Accounts = {
    key: encode(randomBytes()),
    users: { [DEMO_EMAIL]: { id: "u1", hash: await hashPassword(DEMO_PASSWORD) } },
    revoked: [],
    sessions: 0,
  };
  await persist(fresh);
  cached = fresh;
  return fresh;
}

async function reseatedDemo(loaded: Accounts): Promise<Accounts> {
  const demo = loaded.users[DEMO_EMAIL];
  if (!demo || demo.hash.startsWith(`${HASH_PREFIX}$`)) return loaded;
  const next: Accounts = { ...loaded, users: { ...loaded.users, [DEMO_EMAIL]: { id: demo.id, hash: await hashPassword(DEMO_PASSWORD) } } };
  await persist(next);
  return next;
}

function parseAccounts(raw: string): Accounts | null {
  try {
    const parsed = JSON.parse(raw) as { key?: unknown; users?: unknown; revoked?: unknown; sessions?: unknown };
    if (typeof parsed.key !== "string" || typeof parsed.users !== "object" || parsed.users === null) return null;
    const users: Record<string, Account> = {};
    for (const [email, account] of Object.entries(parsed.users as Record<string, Partial<Account>>)) {
      if (typeof account.id !== "string" || typeof account.hash !== "string") return null;
      users[email] = { id: account.id, hash: account.hash };
    }
    return {
      key: parsed.key,
      users,
      revoked: Array.isArray(parsed.revoked) ? parsed.revoked.filter((item): item is string => typeof item === "string") : [],
      sessions: typeof parsed.sessions === "number" ? parsed.sessions : 0,
    };
  } catch {
    return null;
  }
}

async function update(change: (accounts: Accounts) => Accounts): Promise<void> {
  const snapshot = change(await accounts());
  cached = snapshot;
  await persist(snapshot);
}

async function persist(accounts: Accounts): Promise<void> {
  await secrets.write(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function checkedEmail(email: string): string {
  const reason = emailError(email);
  if (reason !== null) throw appError("invalid", reason);
  return email.trim().toLowerCase();
}

async function signInPassword(email: string, password: string, now: number): Promise<TokenSet> {
  const address = checkedEmail(email);
  if (password === "") throw appError("invalid", "Enter a password");
  const book = await accounts();
  const account = book.users[address];
  if (account && (await verifyPassword(password, account.hash))) return begin(account.id, now);
  throw appError("denied", "Wrong email or password");
}

async function signUp(email: string, password: string, now: number): Promise<TokenSet> {
  const address = checkedEmail(email);
  const reason = passwordError(password);
  if (reason !== null) throw appError("invalid", reason);
  const hash = await hashPassword(password);
  const existing = await accounts();
  if (existing.users[address]) throw appError("taken", "An account with this email exists");
  const id = `u${Object.keys(existing.users).length + 1}`;
  let taken = false;
  await update((accounts) => {
    if (accounts.users[address]) {
      taken = true;
      return accounts;
    }
    return { ...accounts, users: { ...accounts.users, [address]: { id, hash } } };
  });
  if (taken) throw appError("taken", "An account with this email exists");
  return begin(id, now);
}
