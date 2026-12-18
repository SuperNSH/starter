import { expect, test } from "nsh/test";
import { openHarness, row } from "./read";

test("formats_utc_wall_time", async () => {
  const app = await openHarness({});
  expect(row(app, "time-id").split("|").slice(0, 3).join("|")).toBe("00:00:00|01:01:01|00:00:00");
});

test("counter_ids_increase", async () => {
  const app = await openHarness({});
  expect(row(app, "time-id").split("|").slice(3).join("|")).toBe("increase|prefixed");
});

test("every_known_key_is_listed_once", async () => {
  const app = await openHarness({});
  expect(row(app, "capabilities").split("|").slice(0, 1).join("|")).toBe("once");
  expect(row(app, "capabilities").split("|")[5]).toBe("17");
});

test("the_manifest_is_read_as_declared", async () => {
  const app = await openHarness({});
  expect(row(app, "capabilities").split("|").slice(1, 5).join("|")).toBe("clipboard|webview|no-share|windows");
  expect(row(app, "capabilities").split("|")[6]).toBe("");
});

test("the_manifest_grants_the_window_the_desktop_app_opens", async () => {
  const app = await openHarness({});
  expect(row(app, "capabilities").split("|")[4]).toBe("windows");
});

test("a_launch_check_is_due_once_a_day", async () => {
  const app = await openHarness({});
  expect(row(app, "update-probe").split("|").slice(7, 11).join("|")).toBe("due|not-due|due|due");
});

test("only_running_steps_are_busy", async () => {
  const app = await openHarness({});
  expect(row(app, "update-probe").split("|").slice(3, 7).join("|")).toBe("checking-busy|installing-busy|ready-idle|uptodate-idle");
});

test("each_support_starts_in_its_phase", async () => {
  const app = await openHarness({});
  expect(row(app, "update-probe").split("|").slice(0, 3).join("|")).toBe('idle|notConfigured|{"kind":"unsupported","why":"why"}');
});

test("the_starter_ships_with_no_feed", async () => {
  const desktop = await openHarness({}, { platform: "macos" });
  expect(row(desktop, "update").split("|")[0]).toBe("notConfigured");
  const phone = await openHarness({});
  expect(row(phone, "update").split("|")[0]).toBe("unsupported");
});

test("the_update_flow_runs_through_its_phases", async () => {
  const app = await openHarness({}, { platform: "macos" });
  await app.press("id:b-fake-updater");
  await app.press("id:b-fake-release");
  await app.press("id:b-update-check");
  await app.waitUntil(() => row(app, "update").startsWith("available|"), { timeout: 5000 });
  expect(row(app, "update").endsWith("1 checks, 0 installs")).toBe(true);
  await app.press("id:b-update-download");
  await app.waitUntil(() => row(app, "update").startsWith("downloading|"), { timeout: 5000 });
  await app.waitUntil(() => row(app, "update").startsWith("ready|"), { timeout: 5000 });
  await app.press("id:b-update-install");
  await app.waitUntil(() => row(app, "update").startsWith("installing|"), { timeout: 5000 });
  expect(row(app, "update").endsWith("1 checks, 1 installs")).toBe(true);
});

test("a_failed_step_says_why_and_retries", async () => {
  const app = await openHarness({}, { platform: "macos" });
  await app.press("id:b-fake-updater");
  await app.press("id:b-fake-fail-check");
  await app.press("id:b-update-check");
  await app.waitUntil(() => row(app, "update").startsWith("failed|"), { timeout: 5000 });
  expect(row(app, "update")).toContain("The check failed: refused by the test");
  await app.press("id:b-update-retry");
  await app.waitUntil(() => row(app, "update").startsWith("failed|"), { timeout: 5000 });
  expect(row(app, "update").endsWith("2 checks, 0 installs")).toBe(true);
});

test("the_newest_is_first_and_the_cap_drops_the_oldest", async () => {
  const app = await openHarness({});
  expect(row(app, "inbox-probe")).toBe("50|n52|50|54");
});

test("email_rules_match_what_forms_need", async () => {
  const app = await openHarness({});
  expect(row(app, "validation").split("|").slice(0, 6).join("|")).toBe("none|some|some|some|some|some");
});

test("password_and_phone_have_floors", async () => {
  const app = await openHarness({});
  expect(row(app, "validation").split("|").slice(6, 13).join("|")).toBe("none|some|none|some|none|some|This field is required");
});

test("strength_scores_length_kinds", async () => {
  const app = await openHarness({});
  expect(row(app, "validation").split("|").slice(13).join("|")).toBe("0|2|4");
});

test("the_fake_api_counts_requests_and_fails_on_demand", async () => {
  const app = await openHarness({});
  expect(row(app, "fake-api")).toBe("10|1|true|2|failed|offline|notFound|6|1|0");
});

test("the_memory_sinks_keep_their_bounds", async () => {
  const app = await openHarness({});
  expect(row(app, "rings")).toBe("500|e100|e599|200|m50|200|b50");
});

test("the_microphone_recorder_starts_idle", async () => {
  const app = await openHarness({});
  expect(row(app, "microphone")).toBe("idle");
});
