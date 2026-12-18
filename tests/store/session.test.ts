import { expect, test } from "nsh/test";
import { openHarness, row, stored, waitRow } from "./read";

type Tokens = { access: string; refresh: string | null; expires_at: number | null; provider: string };

async function signInAsAda(app: Awaited<ReturnType<typeof openHarness>>): Promise<void> {
  await app.press("id:b-memory-secrets");
  await app.press("id:b-sign-in");
  await waitRow(app, "session", /^signedIn\|ada@example\.com\|email\|/);
}

async function secretsOf(app: Awaited<ReturnType<typeof openHarness>>): Promise<Record<string, string>> {
  await app.press("id:b-dump-secrets");
  await waitRow(app, "note", /^\{/);
  return JSON.parse(row(app, "note")) as Record<string, string>;
}

async function runFor(app: Awaited<ReturnType<typeof openHarness>>, ms: number): Promise<void> {
  if (app.clock) await app.clock.fastForward(ms);
}

test("a_session_survives_a_relaunch_until_sign_out", async () => {
  const app = await openHarness({});
  await signInAsAda(app);
  await app.waitUntil(() => stored(app, "app.config").includes('"remember_session":true'), { timeout: 5000 });
  const first = await secretsOf(app);
  const tokens = JSON.parse(first["session.tokens"] ?? "null") as Tokens | null;
  expect(tokens).not.toBeNull();
  expect(tokens?.refresh).not.toBeNull();
  for (const value of Object.values(app.storage())) {
    expect(value.includes(tokens!.access)).toBe(false);
    expect(value.includes(tokens!.refresh!)).toBe(false);
    expect(value.includes("demo-access")).toBe(false);
    expect(value.includes("hunter22")).toBe(false);
  }
  for (const value of Object.values(first)) expect(value.includes("hunter22")).toBe(false);

  const again = await openHarness({ ...app.storage(), "test.secrets": JSON.stringify(first) });
  await waitRow(again, "session", /^signedIn\|ada@example\.com\|email\|/);
  await again.press("id:b-sign-out");
  await waitRow(again, "session", /^signedOut\|\|\|$/);
  let gone: Record<string, string> = {};
  for (let tries = 0; tries < 40 && gone["session.tokens"] !== undefined; tries += 1) {
    await again.wait(50);
    gone = await secretsOf(again);
  }
  expect(gone["session.tokens"]).toBeUndefined();
  expect(stored(again, "app.config")).toContain('"remember_session":false');

  const third = await openHarness(again.storage());
  expect(row(third, "session")).toBe("signedOut|||");
});

test("the_access_token_refreshes_before_it_ends", async () => {
  const app = await openHarness({});
  await signInAsAda(app);
  await waitRow(app, "token-end", /^Access token ends: 00:15:00 UTC$/);
  const first = (await secretsOf(app))["session.tokens"];
  const firstTokens = JSON.parse(first ?? "null") as Tokens | null;
  await runFor(app, 13 * 60 * 1000);
  expect(row(app, "token-end")).toBe("Access token ends: 00:15:00 UTC");
  expect(JSON.parse((await secretsOf(app))["session.tokens"] ?? "null").access).toBe(firstTokens?.access);

  await runFor(app, 60 * 1000);
  await waitRow(app, "token-end", /^Access token ends: 00:29:00 UTC$/);
  const second = JSON.parse((await secretsOf(app))["session.tokens"] ?? "null") as Tokens;
  expect(second.access === firstTokens?.access).toBe(false);
  expect(second.refresh).toBe(firstTokens?.refresh);
  expect(second.expires_at).toBe(29 * 60);

  await runFor(app, 14 * 60 * 1000);
  await waitRow(app, "token-end", /^Access token ends: 00:43:00 UTC$/);
  await app.press("id:b-sign-out");
  await waitRow(app, "session", /^signedOut\|\|\|$/);
});

test("a_wrong_password_is_refused_without_a_session", async () => {
  const app = await openHarness({});
  await app.press("id:b-memory-secrets");
  await app.press("id:b-sign-in-wrong");
  await waitRow(app, "note", /^refused denied$/);
  expect(row(app, "session")).toBe("signedOut|||");
});

test("sign_up_checks_the_password_and_takes_the_account", async () => {
  const app = await openHarness({});
  await app.press("id:b-memory-secrets");
  await app.press("id:b-sign-up-short");
  await waitRow(app, "note", /^refused invalid: Use at least 8 characters$/);
  await app.press("id:b-sign-up");
  await waitRow(app, "note", /^signed up bo$/);
  expect(row(app, "session")).toMatch(/^signedIn\|bo@example\.com\|email\|/);
});

test("a_hash_checks_its_password_only", async () => {
  const app = await openHarness({});
  const parts = row(app, "email").split("|");
  expect(parts.slice(0, 3).join("|")).toBe("hidden|true,false,false|fresh-salt");
});

test("tokens_are_deterministic_signed_and_expire", async () => {
  const app = await openHarness({});
  const parts = row(app, "email").split("|");
  expect(parts.slice(3).join("|")).toBe("deterministic|u1|none|none|none|u1|none");
});

test("debug_never_prints_a_token", async () => {
  const app = await openHarness({});
  expect(row(app, "token").split("|")[0]).toBe("redacted");
});

test("refresh_is_due_inside_the_margin", async () => {
  const app = await openHarness({});
  expect(row(app, "token").split("|").slice(1, 5).join("|")).toBe("not-due|due|due|not-due");
});

test("the_store_round_trips_a_set", async () => {
  const app = await openHarness({});
  expect(row(app, "token").split("|").slice(5).join("|")).toBe("roundtrip|null");
});

test("matches_the_rfc_7636_vectors", async () => {
  const app = await openHarness({});
  expect(row(app, "pkce").split("|").slice(0, 2).join("|")).toBe("vector-ok|challenge-ok");
});

test("fresh_values_are_43_url_safe_characters_and_differ", async () => {
  const app = await openHarness({});
  expect(row(app, "pkce").split("|").slice(2, 5).join("|")).toBe("fresh-ok|state-differs|SecretString([redacted])");
});

test("a_callback_with_another_state_is_refused", async () => {
  const app = await openHarness({});
  const parts = row(app, "wire").split("|");
  expect(parts.slice(0, 8).join("|")).toBe("abc|state_mismatch,state_mismatch,state_mismatch|invalid|denied|access_denied|access_denied|a|r");
});

test("token_responses_and_errors", async () => {
  const app = await openHarness({});
  const parts = row(app, "wire").split("|");
  expect(parts.slice(8, 13).join("|")).toBe("3700|denied|The code is wrong|bad_verification_code|expired");
  expect(parts[13]).toBe("invalid_grant");
});

test("discovery_must_name_its_issuer", async () => {
  const app = await openHarness({});
  const parts = row(app, "wire").split("|");
  expect(parts.slice(15, 19).join("|")).toBe("https://id.example.com/token|null|discovery|42");
  expect(parts[parts.length - 1]).toBe("https://id.example.com/.well-known/openid-configuration");
});

test("users_from_oidc_github_and_id_tokens", async () => {
  const app = await openHarness({});
  const parts = row(app, "wire").split("|");
  expect(parts.slice(18, 23).join("|")).toBe("42|Ada|7|octo|x@y.z");
});

test("nothing_is_configured_by_default_and_blanks_do_not_count", async () => {
  const app = await openHarness({});
  expect(row(app, "auth-config")).toBe("shipped-none|google-null|abc|oidc-null");
});
