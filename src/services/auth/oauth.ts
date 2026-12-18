import { appError } from "../error";
import { bytes, withHeader, type HttpRequest, type HttpResponse } from "../http";
import { httpClient } from "./client";
import { type ClientConfig, client as configuredClient, get as configured } from "./config";
import { generatePkce, type Pkce, SecretString, state } from "./pkce";
import { type AuthProvider, type AuthUser, type Grant, type ProviderId, type TokenSet, tokenSet } from "./token";
import { type Endpoints, discoveryUrl, form, parseCallback, parseDiscovery, parseIdToken, parseToken, parseUser, refused } from "./wire";

export const CALLBACK_SCHEME = "nsh-starter";

export const REDIRECT_URI = "nsh-starter://auth/callback";

const GOOGLE_ISSUER = "https://accounts.google.com";

const GITHUB_API = "https://api.github.com";

const GITHUB: Endpoints = {
  authorize: "https://github.com/login/oauth/authorize",
  token: "https://github.com/login/oauth/access_token",
  userinfo: `${GITHUB_API}/user`,
  revoke: null,
};

export class Launch {
  constructor(
    readonly url: string,
    readonly callbackScheme: string,
    readonly state: SecretString,
    readonly pkce: Pkce,
    readonly redirectUri: string,
  ) {}

  accept(url: string): Grant {
    return { kind: "code", code: parseCallback(url, this.redirectUri, this.state), verifier: this.pkce.verifier };
  }
}

export class OAuthProvider implements AuthProvider {
  readonly id: ProviderId;
  private readonly config: ClientConfig;
  private found: Endpoints | null;

  constructor(id: ProviderId, config: ClientConfig) {
    this.id = id;
    this.config = config;
    this.found = id === "github" ? GITHUB : null;
  }

  private issuer(): string {
    return this.id === "google" ? GOOGLE_ISSUER : (this.config.issuer ?? "");
  }

  private redirectUri(): string {
    return this.config.redirectUri ?? REDIRECT_URI;
  }

  private scopes(): string {
    if (this.config.scopes) return this.config.scopes.join(" ");
    return this.id === "github" ? "read:user user:email" : "openid email profile";
  }

  private async endpoints(): Promise<Endpoints> {
    if (this.found) return this.found;
    const issuer = this.issuer();
    const response = await httpClient().send(withHeader({ method: "GET", url: discoveryUrl(issuer), headers: {} }, "Accept", "application/json"));
    if (!response.ok) throw refused(response.status, "configuration request");
    this.found = parseDiscovery(response.body, issuer);
    return this.found;
  }

  async launch(): Promise<Launch> {
    const endpoints = await this.endpoints();
    const nonce = state();
    const pkce = generatePkce();
    const redirectUri = this.redirectUri();
    let url: URL;
    try {
      url = new URL(endpoints.authorize);
    } catch (error) {
      throw appError("discovery", "The sign-in page's address is not a URL").withDetail(String(error));
    }
    const query = url.searchParams;
    query.set("response_type", "code");
    query.set("client_id", this.config.clientId);
    query.set("redirect_uri", redirectUri);
    query.set("scope", this.scopes());
    query.set("state", nonce.expose());
    query.set("code_challenge", pkce.challenge);
    query.set("code_challenge_method", "S256");
    if (this.id === "google") query.set("access_type", "offline");
    let callbackScheme = CALLBACK_SCHEME;
    try {
      callbackScheme = new URL(redirectUri).protocol.replace(/:$/, "");
    } catch {
      callbackScheme = CALLBACK_SCHEME;
    }
    return new Launch(url.toString(), callbackScheme, nonce, pkce, redirectUri);
  }

  private async tokenRequest(pairs: readonly (readonly [string, string])[], now: number): Promise<TokenSet> {
    const endpoints = await this.endpoints();
    const all: [string, string][] = [...pairs.map(([name, value]): [string, string] => [name, value]), ["client_id", this.config.clientId]];
    if (this.config.clientSecret) all.push(["client_secret", this.config.clientSecret]);
    const request = withHeader(
      withHeader(
        { method: "POST", url: endpoints.token, headers: {}, body: form(all) },
        "Content-Type",
        "application/x-www-form-urlencoded",
      ),
      "Accept",
      "application/json",
    );
    const response = await httpClient().send(request);
    if (!response.ok && response.status !== 400) throw refused(response.status, "token request");
    return parseToken(response.body, this.id, now);
  }

  async signIn(grant: Grant, now: number): Promise<TokenSet> {
    if (grant.kind !== "code") throw appError("unsupported", "This provider signs in through its own page");
    return this.tokenRequest(
      [
        ["grant_type", "authorization_code"],
        ["code", grant.code.expose()],
        ["redirect_uri", this.redirectUri()],
        ["code_verifier", grant.verifier.expose()],
      ],
      now,
    );
  }

  async refresh(tokens: TokenSet, now: number): Promise<TokenSet> {
    const refresh = tokens.refresh;
    if (!refresh) throw appError("expired", "The provider gave no refresh token; sign in again");
    const fresh = await this.tokenRequest(
      [
        ["grant_type", "refresh_token"],
        ["refresh_token", refresh.expose()],
      ],
      now,
    );
    if (fresh.refresh !== null) return fresh;
    return tokenSet(fresh.provider, fresh.access.expose(), refresh.expose(), fresh.idToken?.expose() ?? null, fresh.expiresAt);
  }

  async revoke(tokens: TokenSet): Promise<void> {
    const request = await this.revokeRequest(tokens);
    if (!request) return;
    const response = await httpClient().send(request);
    if (!response.ok) throw refused(response.status, "sign-out");
  }

  private async revokeRequest(tokens: TokenSet): Promise<HttpRequest | null> {
    if (this.id === "github") {
      const secret = this.config.clientSecret;
      if (!secret) return null;
      const basic = btoa(`${this.config.clientId}:${secret}`);
      return withHeader(
        withHeader(
          {
            method: "DELETE",
            url: `${GITHUB_API}/applications/${this.config.clientId}/token`,
            headers: {},
            body: bytes(JSON.stringify({ access_token: tokens.access.expose() })),
          },
          "Authorization",
          `Basic ${basic}`,
        ),
        "Accept",
        "application/vnd.github+json",
      );
    }
    const endpoint = (await this.endpoints()).revoke;
    if (!endpoint) return null;
    const token = tokens.refresh ?? tokens.access;
    return withHeader(
      {
        method: "POST",
        url: endpoint,
        headers: {},
        body: form([
          ["token", token.expose()],
          ["client_id", this.config.clientId],
        ]),
      },
      "Content-Type",
      "application/x-www-form-urlencoded",
    );
  }

  async currentUser(tokens: TokenSet, _now: number): Promise<AuthUser> {
    const userinfo = (await this.endpoints()).userinfo;
    if (!userinfo) {
      const jwt = tokens.idToken;
      const user = jwt ? parseIdToken(jwt.expose()) : null;
      if (!user) throw appError("userinfo", "The provider named no user");
      return user;
    }
    const response: HttpResponse = await httpClient().send(
      withHeader(
        withHeader({ method: "GET", url: userinfo, headers: {} }, "Authorization", `Bearer ${tokens.access.expose()}`),
        "Accept",
        "application/json",
      ),
    );
    if (!response.ok) throw refused(response.status, "user request");
    return parseUser(response.body);
  }
}

export function provider(id: ProviderId): OAuthProvider {
  const found = configuredClient(configured(), id);
  if (!found) throw appError("not_configured", "This provider is not configured").withDetail(id);
  return new OAuthProvider(id, found);
}
