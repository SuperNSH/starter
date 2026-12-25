import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import { migrate } from "../src/store/config";
import { crashStub } from "./store/crashStub";

const CONFIG = "app.config";

function app(options: OpenOptions = {}): Promise<App> {
  return open("..", { clock: { time: 0 }, ...options });
}

async function openDiagnostics(options: OpenOptions = {}): Promise<App> {
  const opened = await app(options);
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-diagnostics");
  await opened.waitFor("text:/Capabilities|CAPABILITIES/");
  return opened;
}

async function run(opened: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await opened.clock!.runFor(Math.min(250, left));
}

const doc = (fields: string): string =>
  `{"schema_version":2,"display_name":"Ada","theme":"system","palette":"default"${fields}}`;

test("config_migration_roundtrip", async () => {
  const opened = await openDiagnostics({ storage: { [CONFIG]: '{"name":"Ada","dark":true}' } });
  await opened.waitFor("text:Ada");
  await opened.waitFor("text:dark");
  await opened.waitFor("text:v2");
  await opened.waitFor("text:app.config");
  const stored = opened.storage()[CONFIG] ?? "";
  expect(stored).toContain('"schema_version":2');
  expect(stored).toContain('"display_name":"Ada"');
  expect(stored).toContain('"theme":"dark"');
});

test("migrate_maps_schema_zero_fields", () => {
  const migrated = migrate('{"name":"Bo","dark":false}');
  expect(migrated.schemaVersion).toBe(2);
  expect(migrated.displayName).toBe("Bo");
  expect(migrated.theme).toBe("system");
  expect(migrated.telemetryMode).toBe("off");
});

test("event_bus_ordering", async () => {
  const opened = await openDiagnostics();
  await opened.press("role:button[Publish test events]");
  await opened.waitFor("text:first");
  const texts = opened.texts();
  const at = (needle: string) => {
    const index = texts.indexOf(needle);
    expect(index).toBeGreaterThanOrEqual(0);
    return index;
  };
  expect(at("first")).toBeLessThan(at("second"));
  expect(at("second")).toBeLessThan(at("third"));
});

test("task_manager_cancel", async () => {
  const opened = await openDiagnostics();
  await opened.press("role:button[Start sample task]");
  await opened.waitFor("text:/running/");
  await opened.press("role:button[Cancel]");
  await opened.waitFor("text:/cancelled/");
  await run(opened, 6000);
  expect(opened.count("text:/#[0-9]+ (done|running)/")).toBe(0);
  expect(opened.count("text:/#[0-9]+ cancelled/")).toBeGreaterThanOrEqual(1);
});

test("task_manager_runs_to_done_and_drains", async () => {
  const opened = await openDiagnostics();
  await opened.press("role:button[Start sample task]");
  await run(opened, 6000);
  await opened.waitFor("text:/#[0-9]+ done/");
  await opened.press("role:button[Start sample task]");
  await opened.press("role:button[Start sample task]");
  await opened.press("role:button[Cancel all]");
  await run(opened, 6000);
  expect(opened.count("text:/#[0-9]+ running/")).toBe(0);
  expect(opened.count("text:/#[0-9]+ cancelled/")).toBeGreaterThanOrEqual(2);
});

test("error_surface_shows_and_dismisses", async () => {
  const opened = await openDiagnostics();
  await opened.press("role:button[Send test error]");
  await opened.waitFor("text:Test error from Diagnostics. Dismiss it when read.");
  await opened.waitFor("text:/raised to verify the central surface/");
  await opened.press("role:button[Dismiss]");
  await opened.waitFor("text:/raised to verify the central surface/", { state: "gone", timeout: 2000 });
});

test("telemetry_modes_gate_and_export", async () => {
  const local = await openDiagnostics({ storage: { [CONFIG]: doc(',"telemetry_mode":"local"') } });
  await local.waitFor("text:On this device");
  await local.press("role:button[Send test event]");
  await local.waitFor("text:/^test_event, page_open/");
  await local.waitFor("text:0 queued, 0 sent");
  await local.dispose();

  const collector = doc(',"telemetry_mode":"remote","telemetry_endpoint":"https://localhost/ok"');
  const remote = await openDiagnostics({
    storage: { [CONFIG]: collector },
    network: {
      "POST https://localhost/ok/v1/logs": { status: 200 },
    },
  });
  await remote.press("role:button[Send test event]");
  await remote.waitFor("text:/^[1-9][0-9]* queued, 0 sent$/");
  await run(remote, 6000);
  await remote.press("role:button[Refresh telemetry]");
  await remote.waitFor("text:/^0 queued, [1-9][0-9]* sent$/");
  await remote.dispose();

  const failing = doc(',"telemetry_mode":"remote","telemetry_endpoint":"https://localhost/fail"');
  const failed = await openDiagnostics({
    storage: { [CONFIG]: failing },
    network: { "POST https://localhost/fail/v1/logs": { error: "refused by the test" } },
  });
  await failed.press("role:button[Send test event]");
  await failed.press("role:button[Flush telemetry]");
  await failed.waitFor("text:/queued, 0 sent; .*refused by the test/");
});

test("connectivity_follows_the_network_and_the_probe", async () => {
  const opened = await openDiagnostics();
  await opened.waitFor("text:Online");
  await opened.press("role:button[Check connectivity]");
  await opened.waitFor("text:Off (no probe URL in the config)");
  await opened.setNetworkState({ kind: "none" });
  await opened.waitFor("text:Offline");
  await opened.dispose();

  const reachable = await openDiagnostics({
    storage: { [CONFIG]: doc(',"connectivity_probe_url":"https://localhost/ok"') },
    network: { "GET https://localhost/ok": { status: 200 } },
  });
  await reachable.press("role:button[Check connectivity]");
  await reachable.waitFor("text:/^Reachable in/");
  await reachable.dispose();

  const unreachable = await openDiagnostics({
    storage: { [CONFIG]: doc(',"connectivity_probe_url":"https://localhost/fail"') },
    network: { "GET https://localhost/fail": { error: "refused by the test" } },
  });
  await unreachable.waitFor("text:Online");
  await unreachable.press("role:button[Check connectivity]");
  await unreachable.waitFor("text:/^Unreachable: .*refused by the test/");
  await unreachable.waitFor("text:Offline");
});

test("config_quarantine_and_lints", async () => {
  const newer = '{"schema_version":99,"display_name":"Zed","hologram":true}';
  const quarantined = await openDiagnostics({ storage: { [CONFIG]: newer } });
  await quarantined.waitFor("text:/set aside; defaults in use: schema 99 is newer than this build's 2/");
  await quarantined.waitFor("text:(not set)");
  expect(quarantined.storage()[CONFIG]).toBe(newer);
  expect(quarantined.storage()["app.config.quarantine"]).toContain("hologram");
  await quarantined.dispose();

  const odd = '{"schema_version":2,"display_name":"","theme":"sepia","palette":"neon"}';
  const lints = await openDiagnostics({ storage: { [CONFIG]: odd } });
  await lints.waitFor('text:warning: Unknown palette "neon"; drawing with Default (palette)');
  await lints.waitFor('text:warning: Unknown theme "sepia"; following the system (theme)');
  await lints.waitFor("text:info: No display name is set (display_name)");
});

test("diagnostics_actions_and_undo_labels", async () => {
  const opened = await openDiagnostics({
    storage: { [CONFIG]: '{"schema_version":2,"display_name":"Ada"}', "app.first_run_done": "done" },
  });
  await opened.waitFor("text:1 to undo, 0 to redo");
  await opened.press("role:button[Copy all diagnostics]");
  await opened.press("role:button[Show the welcome screen]");
  await opened.waitFor("id:first-run");
  await opened.press("role:button[Get started]");
  await opened.waitFor("id:first-run", { state: "gone", timeout: 2000 });
  await opened.press("role:button[Send test error]");
  await opened.waitFor("text:/raised to verify the central surface/");
  await opened.press("role:button[Dismiss latest error]");
  await opened.waitFor("text:/raised to verify the central surface/", { state: "gone", timeout: 2000 });
});

test("a_task_outlives_the_screen_that_started_it", async () => {
  const opened = await openDiagnostics();
  await opened.press("role:button[Start sample task]");
  await opened.waitFor("text:/#[0-9]+ running/");
  await opened.keyboard.press("mod+z");
  await opened.waitFor("text:/Capabilities|CAPABILITIES/", { state: "gone", timeout: 1000 });
  await run(opened, 6000);
  await opened.press("id:page-diagnostics");
  await opened.waitFor("text:/#[0-9]+ done/");
});

test("crash_reports_across_launches", async () => {
  const options = {
    storage: { [CONFIG]: doc("") },
    modules: { process: { "default.dataDir": "/diagnostics" }, "starter-native": crashStub() },
  };
  const first = await openDiagnostics(options);
  await first.press("role:button[Trigger test panic]");
  await first.waitFor("text:Test panic from the app (background thread)");
  await first.dispose();

  const second = await openDiagnostics(options);
  await second.waitFor("text:Test panic from the app (background thread)");
  await second.waitFor("text:1 waiting");
  await second.press("role:button[Copy]");
  await second.press("role:button[Delete]");
  await second.waitFor("text:Test panic from the app (background thread)", { state: "gone", timeout: 1000 });

  await second.press("role:button[Trigger test panic]");
  await second.waitFor("text:Test panic from the app (background thread)");
  await second.press("role:button[Upload reports]");
  await second.waitFor("text:/No endpoint: reports stay on this device/");
});

test("diagnostics_sections_sit_in_two_columns_and_stack_when_narrow", async () => {
  const wide = await openDiagnostics({ platform: "macos", width: 1400, height: 900 });
  const left = wide.layout("id:diagnostics-left")!;
  const right = wide.layout("id:diagnostics-right")!;
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
  expect(right.y).toBe(left.y);
  expect(right.width).toBeCloseTo(left.width, 0);
  await wide.dispose();

  const narrow = await openDiagnostics({ platform: "android", width: 390, height: 800 });
  const top = narrow.layout("id:diagnostics-left")!;
  const below = narrow.layout("id:diagnostics-right")!;
  expect(below.x).toBe(top.x);
  expect(below.y).toBeGreaterThanOrEqual(top.y + top.height);
  expect(top.x + top.width).toBeLessThanOrEqual(390);
});

test("short_facts_sit_side_by_side", async () => {
  const opened = await openDiagnostics({ platform: "macos", width: 1600, height: 900 });
  const name = opened.layout("text:Name")!;
  const version = opened.layout("text:Version")!;
  expect(version.y).toBe(name.y);
  expect(version.x).toBeGreaterThan(name.x + name.width);
});
