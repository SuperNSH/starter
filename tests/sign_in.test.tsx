import { expect, open, test, type App, type StubRequest, type StubResponse } from "nsh/test";
import { pkceFromVerifier } from "../src/services/auth/pkce";
import * as design from "../src/ui/Design";
import { crashStub } from "./store/crashStub";

const ISSUER = "https://localhost";

const revoked: StubRequest[] = [];
const exchanged: StubRequest[] = [];

function field(body: string | null | undefined, name: string): string | null {
  return new URLSearchParams(body ?? "").get(name);
}

function issuerNetwork(): Record<string, StubResponse | ((request: StubRequest) => StubResponse)> {
  return {
    [`GET ${ISSUER}/.well-known/openid-configuration`]: {
      body: {
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/authorize`,
        token_endpoint: `${ISSUER}/token`,
        userinfo_endpoint: `${ISSUER}/userinfo`,
        revocation_endpoint: `${ISSUER}/revoke`,
      },
    },
    [`POST ${ISSUER}/token`]: (request) => {
      exchanged.push(request);
      if (field(request.body, "code") === "good-code") {
        return { body: { access_token: "oidc-access", refresh_token: "oidc-refresh", expires_in: 3600, token_type: "Bearer" } };
      }
      return { status: 400, body: { error: "invalid_grant" } };
    },
    [`GET ${ISSUER}/userinfo`]: (request) =>
      (request.headers.authorization ?? request.headers.Authorization) === "Bearer oidc-access"
        ? { body: { sub: "77", email: "grace@id.example.com", name: "Grace Hopper" } }
        : { status: 401, body: {} },
    [`POST ${ISSUER}/revoke`]: (request) => {
      revoked.push(request);
      return { body: "" };
    },
  };
}

function app(): Promise<App> {
  exchanged.length = 0;
  revoked.length = 0;
  return open("./sign_in_app.tsx", { clock: { time: 0 }, network: issuerNetwork() });
}

async function openSignIn(opened: App): Promise<void> {
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-settings");
  await opened.waitFor("text:You are not signed in.");
  await opened.press("role:button[Sign in]");
  await opened.waitFor("id:sign_in-email");
}

async function signIn(opened: App, email: string, password: string): Promise<void> {
  await opened.type("id:sign_in-email", email);
  await opened.type("id:sign_in-password", password);
  await opened.press("role:button[Sign in]");
}

async function startOidc(opened: App): Promise<string> {
  const before = opened.openedUrls().length;
  await opened.press("role:button[Continue with Example ID]");
  await opened.waitFor("text:Waiting for Example ID…");
  const urls = opened.openedUrls().slice(before);
  expect(urls.length).toBe(1);
  return urls[0];
}

test("a_bad_email_shows_its_field_error_and_signs_no_one_in", async () => {
  const opened = await app();
  await openSignIn(opened);
  await opened.type("id:sign_in-email", "not-an-email");
  expect(opened.shows("Enter a valid email address")).toBe(false);
  await opened.press("role:button[Sign in]");
  await opened.waitFor("text:Enter a valid email address");
  await opened.waitFor("text:Enter your password");
  expect(opened.count("id:sign_in-account")).toBe(0);
  await opened.type("id:sign_in-password", "secret");
  await opened.waitFor("text:Enter your password", { state: "gone", timeout: 1000 });
  expect(opened.shows("Enter a valid email address")).toBe(true);
});

test("a_new_account_signs_up_then_signs_in_and_a_wrong_password_is_refused", async () => {
  const opened = await app();
  await openSignIn(opened);
  await opened.press("role:button[Create an account]");
  await opened.waitFor("id:sign_in-confirm");
  await opened.type("id:sign_in-email", "lin@example.com");
  await opened.type("id:sign_in-password", "short");
  await opened.type("id:sign_in-confirm", "other");
  await opened.press("role:button[Create account]");
  await opened.waitFor("text:Use at least 8 characters");
  await opened.waitFor("text:Passwords do not match");
  await opened.clear("id:sign_in-password");
  await opened.type("id:sign_in-password", "longenough");
  await opened.clear("id:sign_in-confirm");
  await opened.type("id:sign_in-confirm", "longenough");
  await opened.press("role:button[Create account]");
  await opened.waitFor("id:sign_in-account");
  expect(opened.shows("lin@example.com")).toBe(true);
  expect(opened.shows("Signed in with Email and password")).toBe(true);

  await opened.press("role:button[Sign out]");
  await opened.waitFor("id:sign_in-email");
  await signIn(opened, "lin@example.com", "not-the-password");
  await opened.waitFor("text:Wrong email or password");
  expect(opened.count("id:sign_in-account")).toBe(0);

  await opened.clear("id:sign_in-password");
  await opened.type("id:sign_in-password", "longenough");
  await opened.press("role:button[Sign in]");
  await opened.waitFor("id:sign_in-account");
  expect(opened.shows("lin@example.com")).toBe(true);
});

test("an_email_that_has_an_account_cannot_sign_up_again", async () => {
  const opened = await app();
  await openSignIn(opened);
  await opened.press("role:button[Create an account]");
  await opened.waitFor("id:sign_in-confirm");
  await opened.type("id:sign_in-email", "ada@example.com");
  await opened.type("id:sign_in-password", "longenough");
  await opened.type("id:sign_in-confirm", "longenough");
  await opened.press("role:button[Create account]");
  await opened.waitFor("text:An account with this email already exists");
  expect(opened.count("id:sign_in-account")).toBe(0);
});

test("an_unconfigured_provider_says_so_and_cannot_be_pressed", async () => {
  const opened = await app();
  await openSignIn(opened);
  await opened.waitFor("id:sign_in-provider-google");
  expect(opened.shows("Continue with Google")).toBe(true);
  expect(opened.shows("Continue with GitHub")).toBe(true);
  expect(opened.shows("Continue with Example ID")).toBe(true);
  expect(opened.count("text:Not configured: add its client id to src/services/auth/providers.json.")).toBe(2);
  await expect(opened.press("role:button[Continue with Google]")).rejects.toThrow("is disabled");
  expect(opened.openedUrls()).toEqual([]);
});

test("the_oidc_flow_signs_in_with_pkce_and_revokes_on_sign_out", async () => {
  const opened = await app();
  await openSignIn(opened);
  const authorize = await startOidc(opened);
  expect(authorize.startsWith(`${ISSUER}/authorize?`)).toBe(true);
  const query = new URL(authorize).searchParams;
  expect(query.get("client_id")).toBe("starter-client");
  expect(query.get("code_challenge_method")).toBe("S256");
  const state = query.get("state") ?? "";
  const challenge = query.get("code_challenge") ?? "";

  await opened.openWithUrl(`nsh-starter://auth/callback?code=good-code&state=${state}`);
  await opened.waitFor("id:sign_in-account");
  expect(opened.shows("Grace Hopper")).toBe(true);
  expect(opened.shows("Signed in with Example ID")).toBe(true);

  const sent = exchanged.map((request) => request.body ?? "").find((body) => field(body, "code") === "good-code");
  expect(sent).toBeDefined();
  expect(pkceFromVerifier(field(sent, "code_verifier") ?? "").challenge).toBe(challenge);
  expect(field(sent, "redirect_uri")).toBe("nsh-starter://auth/callback");

  await opened.press("role:button[Sign out]");
  await opened.waitFor("id:sign_in-email");
  await opened.waitUntil(() => revoked.some((request) => field(request.body, "token") === "oidc-refresh"), { timeout: 30000 });
});

test("a_callback_with_another_state_is_refused", async () => {
  const opened = await app();
  await openSignIn(opened);
  await startOidc(opened);
  await opened.openWithUrl("nsh-starter://auth/callback?code=good-code&state=forged");
  await opened.waitFor("text:The sign-in answer did not match the request, so it was refused.");
  expect(opened.count("id:sign_in-account")).toBe(0);
  expect(opened.shows("Continue with Example ID")).toBe(true);
});

test("settings_shows_the_provider_expiry_and_token_store_and_signs_out", async () => {
  const opened = await app();
  await openSignIn(opened);
  await signIn(opened, "ada@example.com", "hunter22");
  await opened.waitFor("id:sign_in-account");

  await opened.back();
  await opened.waitFor("id:settings-account");
  await opened.waitFor("text:ada");
  expect(opened.shows("Provider: Email and password")).toBe(true);
  expect(opened.shows("id:settings-account-expiry >> text:Access token ends")).toBe(true);
  expect(opened.shows("id:settings-account-expiry >> text:00:15:00 UTC")).toBe(true);
  expect(opened.shows("id:settings-account-store >> text:Tokens kept in")).toBe(true);
  expect(opened.shows("id:settings-account-store >> text:memory (tests)")).toBe(true);
  await opened.press("role:button[Sign out]");
  await opened.waitFor("text:You are not signed in.");
});

async function inShell(width: number, height: number): Promise<App> {
  const opened = await open("..", { platform: "macos", width, height, clock: { time: 0 }, modules: { "starter-native": crashStub() } as never });
  await opened.waitFor("id:page-sign_in");
  await opened.press("id:page-sign_in");
  await opened.waitFor("id:sign_in-email");
  return opened;
}

test("the_desktop_starts_the_form_on_the_page_margin_with_the_providers_beside_it", async () => {
  const opened = await inShell(1512, 944);
  const page = opened.layout("id:sign_in-scroll")!;
  const form = opened.layout("id:sign_in-form")!;
  const providers = opened.layout("id:sign_in-providers")!;
  expect(form.x - page.x).toBe(design.space.page.desktop);
  expect(providers.y).toBe(form.y);
  expect(providers.x).toBeGreaterThan(form.x + form.width);
  expect(page.x + page.width - (providers.x + providers.width)).toBe(design.space.page.desktop);
});

test("a_narrow_window_stacks_the_providers_under_the_form", async () => {
  const opened = await inShell(700, 700);
  const form = opened.layout("id:sign_in-form")!;
  const providers = opened.layout("id:sign_in-providers")!;
  expect(providers.x).toBe(form.x);
  expect(providers.y).toBeGreaterThanOrEqual(form.y + form.height);
});

test("the_signed_in_account_keeps_to_one_column", async () => {
  const opened = await app();
  await openSignIn(opened);
  await opened.setViewport(1512, 944);
  const form = opened.layout("id:sign_in-form")!;
  await signIn(opened, "ada@example.com", "hunter22");
  await opened.waitFor("id:sign_in-account");
  const account = opened.layout("id:sign_in-account")!;
  expect(account.x).toBe(form.x);
  expect(account.width).toBe(form.width);
});
