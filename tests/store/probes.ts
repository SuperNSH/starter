import { memoryBackend } from "nsh-microphone/memory";
import { Recorder } from "nsh-microphone";
import { platform } from "nsh";
import { KNOWN_CAPABILITIES, isDeclared, registry } from "../../src/services/capabilities";
import { scrubHome } from "../../src/services/crashReport";
import { api, like, post, postsPage, setFailEvery, setLatency, setOffline } from "../../src/services/fakeApi";
import { parseLogLine } from "../../src/services/logging";
import { info } from "../../src/services/manifest";
import { encode, pkceFromVerifier, generatePkce, state } from "../../src/services/auth/pkce";
import { parseCallback, parseDiscovery, parseIdToken, parseToken, parseUser, discoveryUrl } from "../../src/services/auth/wire";
import { toJson, fromJson, tokenSet, needsRefresh } from "../../src/services/auth/token";
import { encode as encodeOtlp, logsUrl } from "../../src/services/telemetry/otlp";
import { appError } from "../../src/services/error";
import { formatTime } from "../../src/services/time";
import { nextId, newId } from "../../src/services/id";
import { emailError, passwordConfirmError, passwordError, passwordStrength, phoneError, requiredError } from "../../src/services/validation";
import { client, get, parseConfig } from "../../src/services/auth/config";
import { EMPTY, push, unreadOf } from "../../src/store/inbox";
import { events, publish, subscribe, TOPIC_APP_ERROR, TOPIC_CONFIG_SAVED, TOPIC_FIRST_RUN, TOPIC_TASK } from "../../src/store/eventBus";
import { sink as analyticsSink } from "../../src/services/analytics";
import { sink as monitoringSink } from "../../src/services/monitoring";
import { type Accounts, check, hashPassword, sign, verifyPassword } from "../../src/services/auth/email";
import { UndoHistory } from "../../src/store/undo";
import { busy, due, initial } from "../../src/store/update";
import { PALETTES, paletteOf, themeJson, modes } from "../../src/store/appearance/presets";
import { migrate, newConfig, type AppConfig } from "../../src/store/config/migrate";
import { NAME_MAX, validate } from "../../src/store/config/validation";
import { CONFIGURED, NOT_CONFIGURED, unsupported } from "../../src/services/updater";

const OCTETS = [116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121];
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const REDIRECT = "nsh-starter://auth/callback";

function codeOf(run: () => unknown): string {
  try {
    run();
    return "ok";
  } catch (error) {
    const e = error as { code?: string; message?: string; detail?: string };
    return `${e.code ?? ""}|${e.message ?? ""}${e.detail === undefined ? "" : `|${e.detail}`}`;
  }
}

export function pkceProbe(): string {
  const pair = generatePkce();
  const verifier = pair.verifier.expose();
  const fresh = verifier.length === 43 && /^[A-Za-z0-9_-]+$/.test(verifier) && pair.challenge === pkceFromVerifier(verifier).challenge;
  return [
    encode(new Uint8Array(OCTETS)) === VERIFIER ? "vector-ok" : "vector-bad",
    pkceFromVerifier(VERIFIER).challenge === CHALLENGE ? "challenge-ok" : "challenge-bad",
    fresh ? "fresh-ok" : "fresh-bad",
    state().expose() !== state().expose() ? "state-differs" : "state-same",
    String(pair.verifier),
  ].join("|");
}

export function wireProbe(): string {
  const expected = state();
  const ok = parseCallback(`${REDIRECT}?code=abc&state=${expected.expose()}`, REDIRECT, expected).expose();
  const mismatches = [
    `${REDIRECT}?code=abc&state=other`,
    `${REDIRECT}?code=abc`,
    `${REDIRECT}?code=abc&state=${expected.expose()}-and-more`,
  ].map((url) => codeOf(() => parseCallback(url, REDIRECT, expected)).split("|")[0]);
  const elsewhere = codeOf(() => parseCallback("nsh-starter://elsewhere?code=abc&state=" + expected.expose(), REDIRECT, expected)).split("|")[0];
  const refused = codeOf(() => parseCallback(`${REDIRECT}?error=access_denied&state=${expected.expose()}`, REDIRECT, expected));
  const bytes = (text: string) => new TextEncoder().encode(text);
  const tokens = parseToken(bytes('{"access_token":"a","refresh_token":"r","expires_in":3600,"token_type":"Bearer"}'), "google", 100);
  const badCode = codeOf(() => parseToken(bytes('{"error":"bad_verification_code","error_description":"The code is wrong"}'), "github", 0));
  const gone = codeOf(() => parseToken(bytes('{"error":"invalid_grant"}'), "oidc", 0));
  const doc = bytes('{"issuer":"https://id.example.com/","authorization_endpoint":"https://id.example.com/auth","token_endpoint":"https://id.example.com/token","revocation_endpoint":"https://id.example.com/revoke"}');
  const endpoints = parseDiscovery(doc, "https://id.example.com");
  const evil = codeOf(() => parseDiscovery(doc, "https://evil.example.com"));
  const oidc = parseUser(bytes('{"sub":"42","email":"a@b.c","name":"Ada"}'));
  const github = parseUser(bytes('{"id":7,"login":"octo","email":null,"name":null}'));
  const claims = encode(new Uint8Array(bytes('{"sub":"9","email":"x@y.z"}')));
  const fromJwt = parseIdToken(`h.${claims}.s`);
  return [
    ok,
    mismatches.join(","),
    elsewhere,
    refused,
    `${tokens.access.expose()}|${tokens.refresh?.expose()}|${tokens.expiresAt}`,
    badCode,
    gone,
    `${endpoints.token}|${endpoints.userinfo}`,
    evil.split("|")[0],
    `${oidc.id}|${oidc.displayName}`,
    `${github.id}|${github.displayName}`,
    fromJwt?.email ?? "none",
    parseIdToken("not-a-jwt") === null ? "no-jwt" : "jwt?",
    discoveryUrl("https://id.example.com/"),
  ].join("|");
}

export function tokenProbe(): string {
  const set = (expiresAt: number | null) => tokenSet("email", "access-value", "refresh-value", null, expiresAt);
  const printed = String(set(10));
  return [
    printed.includes("access-value") || printed.includes("refresh-value") ? "leaks" : "redacted",
    needsRefresh(set(1000), 900, 60) ? "due" : "not-due",
    needsRefresh(set(1000), 940, 60) ? "due" : "not-due",
    needsRefresh(set(1000), 2000, 60) ? "due" : "not-due",
    needsRefresh(set(null), Number.MAX_SAFE_INTEGER, 60) ? "due" : "not-due",
    JSON.stringify(fromJson(toJson(set(5)))) === JSON.stringify(set(5)) ? "roundtrip" : "broken",
    fromJson("not json") === null ? "null" : "parsed",
  ].join("|");
}

export function otlpProbe(): string {
  const doc = JSON.parse(encodeOtlp([{ severity: "INFO", body: "page_open", attributes: { page: "settings", depth: 1 }, atMs: 2 }], "app", "1.0")) as {
    resourceLogs: { resource: { attributes: { key: string; value: { stringValue: string } }[] }; scopeLogs: { logRecords: { timeUnixNano: string; body: { stringValue: string }; attributes: { key: string; value: { stringValue: string } }[] }[] }[] }[];
  };
  const log = doc.resourceLogs[0].scopeLogs[0].logRecords[0];
  return [log.timeUnixNano, log.body.stringValue, log.attributes[0].key, log.attributes[0].value.stringValue, doc.resourceLogs[0].resource.attributes[0].value.stringValue, logsUrl("http://c:4318/")].join("|");
}

export function validationProbe(): string {
  return [
    emailError("ada@example.com") ?? "none",
    emailError("") ? "some" : "none",
    emailError("ada") ? "some" : "none",
    emailError("ada@localhost") ? "some" : "none",
    emailError("ada@ example.com") ? "some" : "none",
    emailError("ada@example.com.") ? "some" : "none",
    passwordError("longenough") ?? "none",
    passwordError("short") ? "some" : "none",
    passwordConfirmError("a", "a") ?? "none",
    passwordConfirmError("a", "b") ? "some" : "none",
    phoneError("+1 (555) 010-1234") ?? "none",
    phoneError("555") ? "some" : "none",
    requiredError("  ") ?? "none",
    String(passwordStrength("")),
    String(passwordStrength("abcdefgh")),
    String(passwordStrength("Abcdefg1")),
  ].join("|");
}

export function timeIdProbe(): string {
  const first = nextId();
  const second = nextId();
  return [formatTime(0), formatTime(3_661_000), formatTime(-5), second > first ? "increase" : "flat", newId("x").startsWith("x-") ? "prefixed" : "bare"].join("|");
}

export function capabilitiesProbe(): string {
  const names = registry().map((capability) => capability.name);
  const once = ["windows", "network", "webview", "statusBar", "clipboard", "picker", "share", "speech", "notifications", "audio", "mediaLibrary", "application", "homeDir", "openUrl", "process", "fs", "host"].every((known) => names.filter((name) => name === known).length === 1);
  return [once ? "once" : "dupes", isDeclared("clipboard") ? "clipboard" : "no-clipboard", isDeclared("webview") ? "webview" : "no-webview", isDeclared("share") ? "share" : "no-share", isDeclared("windows") ? "windows" : "no-windows", KNOWN_CAPABILITIES.length, registry().filter((capability) => capability.degraded).map((capability) => capability.name).join(",")].join("|");
}

export function logProbe(): string {
  const line = parseLogLine("2026-11-12T08:30:05.123Z INFO  js: hello world");
  return [line ? `${line.level}:${line.message}:${line.atMs}` : "unparsed", String(parseLogLine("garbage")), String(parseLogLine("2026-11-12T08:30:05.123Z ERROR panic: boom")?.level)].join("|");
}

export function inboxProbe(): string {
  let box = EMPTY;
  for (let n = 0; n < 53; n += 1) box = push(box, `n${n}`, "", n, true).inbox;
  return [box.entries.length, box.entries[0]?.title, unreadOf(box), box.nextId].join("|");
}

export function undoProbe(): string {
  let history = new UndoHistory();
  const first = history.stepBack(() => ({ kind: "nav", routes: [] }));
  history = history.record(["diagnostics"]);
  const undone = history.stepBack(() => ({ kind: "nav", routes: [] }));
  const redone = undone ? undone.history.stepForward(() => ({ kind: "nav", routes: ["diagnostics"] })) : null;
  let bounded = new UndoHistory();
  for (let depth = 0; depth < 60; depth += 1) bounded = bounded.record(Array.from({ length: depth }, () => "diagnostics"));
  const firstKept = bounded.entries()[0];
  let mixed = new UndoHistory();
  mixed = mixed.push({ label: "Go to Settings", change: { kind: "nav", routes: [] } });
  mixed = mixed.push({ label: "Theme change", change: { kind: "dark", wasDark: false } });
  const back = mixed.stepBack(() => ({ kind: "dark", wasDark: true }));
  const forward = back ? back.history.stepForward(() => ({ kind: "dark", wasDark: false })) : null;
  return [
    first === null ? "empty" : "nonempty",
    JSON.stringify(undone?.entry.change),
    redone === null ? "no-redo" : JSON.stringify(redone.entry.change),
    String(bounded.depth()[0]),
    String(firstKept?.change.kind === "nav" ? firstKept.change.routes.length : -1),
    mixed.labels().join(","),
    JSON.stringify(back?.entry.change),
    back ? back.history.depth().join("/") : "",
    JSON.stringify(forward?.entry.change),
    forward?.entry.label ?? "",
  ].join("|");
}

export function crashProbe(): string {
  return [scrubHome("/Users/ada/src/main.rs:1:1", "/Users/ada"), scrubHome("/x", ""), info().name, info().id, info().version].join("|");
}

export function updateProbe(): string {
  return [
    initial(CONFIGURED).kind,
    initial(NOT_CONFIGURED).kind,
    JSON.stringify(initial(unsupported("why"))),
    busy({ kind: "checking" }) ? "checking-busy" : "checking-idle",
    busy({ kind: "installing" }) ? "installing-busy" : "installing-idle",
    busy({ kind: "ready", version: "1.1.0" }) ? "ready-busy" : "ready-idle",
    busy({ kind: "upToDate" }) ? "uptodate-busy" : "uptodate-idle",
    due(null, 0) ? "due" : "not-due",
    due(1000, 1000 + 86_400_000 - 1) ? "due" : "not-due",
    due(1000, 1000 + 86_400_000) ? "due" : "not-due",
    due(5000, 1000) ? "due" : "not-due",
    platform.os,
  ].join("|");
}

export function errorProbe(): string {
  const root = appError("c", "root");
  const chain = appError("a", "outer").withCause(appError("b", "middle").withCause(root));
  return [chain.chain().map((error) => error.code).join(","), chain.toString(), chain.withDetail("why").detail ?? "none", appError("x", "y").id < nextId() ? "ids-increase" : "flat"].join("|");
}

export function authConfigProbe(): string {
  const shipped = get();
  const parsed = parseConfig({ google: { client_id: " " }, github: { client_id: "abc" }, oidc: { client_id: "x" } });
  return [
    client(shipped, "google") === null && client(shipped, "github") === null && client(shipped, "oidc") === null ? "shipped-none" : "shipped-set",
    client(parsed, "google") === null ? "google-null" : "google-kept",
    client(parsed, "github")?.clientId ?? "none",
    client(parsed, "oidc") === null ? "oidc-null" : "oidc-kept",
  ].join("|");
}

export async function fakeApiProbe(): Promise<string> {
  setLatency(0);
  const page = await postsPage(0);
  const liked = await like(3, true);
  const detail = await post(3);
  setFailEvery(1);
  const failed = await postsPage(0).then(() => "ok", (error: { kind?: string }) => error.kind ?? String(error));
  setFailEvery(0);
  setOffline(true);
  const offline = await postsPage(0).then(() => "ok", (error: { kind?: string }) => error.kind ?? String(error));
  setOffline(false);
  const missing = await post(99).then(() => "ok", (error: { kind?: string }) => error.kind ?? String(error));
  return [page.posts.length, String(page.nextCursor), String(liked.liked), String(detail.revision), failed, offline, missing, api().requests, api().failures, api().inFlight].join("|");
}

export function migrateProbe(): string {
  const on = migrate('{"schema_version":1,"telemetry_enabled":true,"display_name":"A"}');
  const off = migrate('{"schema_version":1,"telemetry_enabled":false}');
  const partial = migrate('{"schema_version":2,"display_name":"P"}');
  const newer = codeOf(() => migrate('{"schema_version":99,"display_name":"Z"}'));
  const v0 = migrate('{"name":"Bo","dark":false}');
  const notJson = codeOf(() => migrate("{nope"));
  const badFit = codeOf(() => migrate('{"schema_version":2,"telemetry_mode":"Local"}'));
  const noShape = codeOf(() => migrate('{"schema_version":0,"name":"Bo"}'));
  return [
    on.telemetryMode,
    off.telemetryMode,
    String(off.schemaVersion),
    partial.theme,
    partial.palette,
    partial.interfaceStyle,
    partial.telemetryMode,
    newer,
    `${v0.schemaVersion}|${v0.displayName}|${v0.theme}|${v0.telemetryMode}`,
    notJson.split("|")[0],
    badFit.split("|")[0],
    noShape.split("|")[0],
    newConfig().telemetryMode,
  ].join("|");
}

export function validateProbe(): string {
  const fields = (config: AppConfig) => validate(config).map((lint) => lint.field);
  const clean = { ...newConfig(), displayName: "Ada" };
  const odd = { ...clean, palette: "neon", theme: "sepia", crashReportEndpoint: "ftp://x" };
  const unnamed = newConfig();
  const long = { ...unnamed, displayName: "x".repeat(NAME_MAX + 1) };
  const fits = { ...unnamed, displayName: "x".repeat(NAME_MAX) };
  const remote = { ...unnamed, telemetryMode: "remote" as const };
  return [
    String(validate(clean).length),
    fields(odd).join(","),
    String(validate(odd)[2].severity),
    String(validate(unnamed)[0].severity),
    fields(long).join(","),
    String(validate(long)[0].severity),
    String(validate(fits).length),
    fields(remote).join(","),
  ].join("|");
}

export function palettesProbe(): string {
  let ok = true;
  for (const palette of PALETTES) {
    const theme = themeJson(palette);
    const light = theme.cssVars.light ?? {};
    const dark = theme.cssVars.dark ?? {};
    const [hasLight, hasDark] = modes(palette);
    if (!("success" in light) || !("chart-5" in light) || !("success" in dark) || !("chart-5" in dark) || !(hasLight || hasDark)) ok = false;
  }
  const gruvbox = paletteOf("gruvbox");
  const merged = gruvbox ? themeJson(gruvbox) : { cssVars: {} };
  return [String(PALETTES.length), ok ? "ok" : "broken", String(merged.cssVars.light?.background ?? ""), typeof merged.cssVars.theme?.["font-sans"]].join("|");
}

export function busProbe(): string {
  const heard: string[] = [];
  const stop = subscribe(TOPIC_TASK, (event) => heard.push(event.payload));
  publish("diagnostic.batch", "before");
  publish(TOPIC_TASK, "tick");
  stop();
  publish(TOPIC_TASK, "after");
  return [TOPIC_APP_ERROR, TOPIC_CONFIG_SAVED, TOPIC_FIRST_RUN, TOPIC_TASK, heard.join(",") || "none", String(events().some((event) => event.payload === "before"))].join("|");
}

export function ringsProbe(): string {
  for (let i = 0; i < 600; i += 1) analyticsSink().track(`e${i}`, {});
  const monitoring = monitoringSink();
  for (let i = 0; i < 250; i += 1) monitoring.recordError(appError("code", `m${i}`));
  for (let i = 0; i < 250; i += 1) monitoring.breadcrumb(`b${i}`);
  const events = analyticsSink().events();
  const kept = monitoring.errors();
  return [String(events.length), events[0]?.name ?? "", events[events.length - 1]?.name ?? "", String(kept.length), kept[0]?.error.message ?? "", String(monitoring.breadcrumbs().length), monitoring.breadcrumbs()[0]?.message ?? ""].join("|");
}

export async function emailProbe(): Promise<string> {
  const stored = await hashPassword("correct horse");
  const again = await hashPassword("correct horse");
  const checks = [(await verifyPassword("correct horse", stored)), (await verifyPassword("wrong horse", stored)), (await verifyPassword("correct horse", "garbage"))];
  const book: Accounts = { key: "test-key", users: {}, revoked: [], sessions: 0 };
  const token = sign(book.key, "access", "u1", 100);
  const forged = token.replace(".u1.", ".u2.");
  const dot = token.lastIndexOf(".");
  const revoked: Accounts = { ...book, revoked: [token.slice(dot + 1)] };
  return [
    stored.includes("correct horse") ? "leaks" : "hidden",
    checks.join(","),
    stored === again ? "same-salt" : "fresh-salt",
    token === sign(book.key, "access", "u1", 100) ? "deterministic" : "random",
    check(book, token, "access", 99) ?? "none",
    check(book, token, "access", 100) ?? "none",
    check(book, token, "refresh", 50) ?? "none",
    check(book, forged, "access", 50) ?? "none",
    check(book, token, "access", 50) ?? "none",
    check(revoked, token, "access", 50) ?? "none",
  ].join("|");
}

export function microphoneProbe(): string {
  const recorder = new Recorder({ backend: memoryBackend() });
  return recorder.state();
}
