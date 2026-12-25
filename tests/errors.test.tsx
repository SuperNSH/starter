import { expect, open, test, type App, type OpenOptions } from "nsh/test";
import { crashStub } from "./store/crashStub";
import { backoff, ATTEMPTS } from "../src/showcase/errors/async_ops";
import { price } from "../src/showcase/errors/boundary";
import { causeLine, exportFailure } from "../src/showcase/errors/structured";
import { chainOf, loadSettings, missingPath } from "../src/showcase/errors/fs";
import { ageProblem, emailProblem } from "../src/showcase/errors/surfaces";

const PAGE_TEXT = "text:Raise every kind of error and watch each surface handle it.";

function app(options: OpenOptions = {}): Promise<App> {
  return open("..", { clock: { time: 0 }, width: 1024, height: 1600, ...options });
}

async function openErrors(options: OpenOptions = {}): Promise<App> {
  const opened = await app(options);
  await opened.waitFor("text:Everything the boilerplate demonstrates, one page each.");
  await opened.press("id:page-errors");
  await opened.waitFor(PAGE_TEXT);
  return opened;
}

async function run(opened: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await opened.clock!.runFor(Math.min(250, left));
}

test("an_app_error_shows_in_the_banner_and_dismisses", async () => {
  const opened = await openErrors();
  await opened.press("role:button[Network error]");
  await opened.waitFor("role:alert >> text:Could not reach the server");
  await opened.waitFor("text:network · GET /reports: connection reset");
  await opened.press("role:button[Storage error]");
  await opened.waitFor("role:alert >> text:The app's storage is full");
  await opened.waitFor("text:2 errors queued (the banner shows the newest)");
  await opened.press("role:button[Dismiss]");
  await opened.waitFor("role:alert >> text:Could not reach the server");
  await opened.press("role:button[Internal error]");
  await opened.press("role:button[Clear all queued errors]");
  await opened.waitFor("role:alert", { state: "gone", timeout: 1000 });
  await opened.waitFor("text:No errors queued");
});

test("a_toast_shows_the_failure_and_times_out", async () => {
  const opened = await openErrors();
  await opened.press("role:button[Copy failed]");
  await opened.waitFor("label:Could not copy: the clipboard is busy");
  await run(opened, 7000);
  await opened.waitFor("label:Could not copy: the clipboard is busy", { state: "gone", timeout: 1000 });
  expect(opened.shows("clipboard.busy")).toBe(true);
});

test("field_errors_wait_for_validate_then_follow_edits", async () => {
  const opened = await openErrors();
  await opened.type("id:errors-age", "300");
  expect(opened.shows("Enter an age from 1 to 120.")).toBe(false);
  await opened.press("role:button[Validate]");
  await opened.waitFor("text:Enter an email address.");
  await opened.waitFor("text:Enter an age from 1 to 120.");
  await opened.type("id:errors-email", "ada@example.com");
  await opened.waitFor("text:Enter an email address.", { state: "gone", timeout: 1000 });
  await opened.clear("id:errors-age");
  await opened.type("id:errors-age", "36");
  await opened.waitFor("text:Enter an age from 1 to 120.", { state: "gone", timeout: 1000 });
  await opened.press("role:button[Validate]");
  await opened.waitFor("text:Looks good.");
});

test("a_panicking_widget_falls_back_and_reset_recovers", async () => {
  const opened = await openErrors();
  await opened.waitFor("text:Price: $12.00");
  await opened.press("role:button[Crash the widget]");
  await opened.waitFor("text:This part of the page failed.");
  await opened.waitFor("text:/missing field `price`/");
  expect(opened.count("text:Price: $12.00")).toBe(0);
  await opened.press("role:button[Network error]");
  await opened.waitFor("role:alert >> text:Could not reach the server");
  await opened.press("role:button[Reset the widget]");
  await opened.waitFor("text:Price: $12.00");
  expect(opened.count("id:errors-fallback")).toBe(0);
});

test("a_failing_load_backs_off_and_then_loads", async () => {
  const opened = await openErrors();
  await opened.press("role:button[Load report]");
  await opened.waitFor("text:Loading, attempt 1 of 4…");
  await run(opened, 450);
  await opened.waitFor("text:Attempt 1 failed. Retrying in 0.5 s…");
  await run(opened, 1000);
  await opened.waitFor("text:Attempt 2 failed. Retrying in 1.0 s…");
  await run(opened, 3000);
  await opened.waitFor("text:Loaded 128 rows after 3 attempts.");
});

test("a_load_that_always_fails_gives_up_and_offers_retry", async () => {
  const opened = await openErrors();
  await opened.press("role:switch[Always fail]");
  await opened.press("role:button[Load report]");
  await run(opened, 10000);
  await opened.waitFor("text:Gave up after 4 attempts.");
  await opened.press("role:switch[Always fail]");
  await opened.press("role:button[Try again]");
  await run(opened, 5000);
  await opened.waitFor("text:Loaded 128 rows after 3 attempts.");
});

test("a_short_timeout_fires_and_a_long_one_gets_the_answer", async () => {
  const opened = await openErrors();
  await opened.press("role:button[Call, 2 s timeout]");
  await opened.waitFor("text:Waiting for the service (gives up after 2 s)…");
  await run(opened, 2100);
  await opened.waitFor("text:Timed out after 2 s. Try a longer timeout.");
  await opened.waitFor("text:The service did not answer within 2 s");
  await opened.press("role:button[Call, 8 s timeout]");
  await run(opened, 6000);
  await opened.waitFor("text:The service answered in 5 s.");
  await run(opened, 4000);
  expect(opened.shows("The service answered in 5 s.")).toBe(true);
});

test("offline_shows_a_banner_and_holds_sync", async () => {
  const opened = await openErrors();
  expect(opened.count("id:errors-offline-banner")).toBe(0);
  await opened.press("role:switch[Simulate offline]");
  await opened.waitFor("id:errors-offline-banner");
  await opened.press("role:button[Sync now]");
  await opened.waitFor("text:Not synced: you are offline. Your changes are kept.");
  await opened.press("role:switch[Simulate offline]");
  await opened.waitFor("id:errors-offline-banner", { state: "gone", timeout: 1000 });
  await opened.press("role:button[Sync now]");
  await opened.waitFor("text:/^Synced at /");
});

test("the_structured_error_shows_its_chain_and_raises", async () => {
  const opened = await openErrors();
  await opened.waitFor("id:errors-chain >> text:report.export");
  expect(opened.count("id:errors-chain >> text:Caused by")).toBe(2);
  await opened.waitFor("text:Context: os error 28");
  await opened.press("role:button[Raise the export error]");
  await opened.waitFor("role:alert >> text:Could not export the November report");
  await opened.waitFor("text:report.export · storage: The app's storage is full ← io: No space left on device");
});

test("the_log_lists_newest_first_and_clears", async () => {
  const opened = await openErrors();
  await opened.waitFor("text:Nothing raised yet.");
  await opened.press("role:button[Network error]");
  await opened.press("role:button[Copy failed]");
  await opened.waitFor("text:2 entries");
  const texts = opened.texts();
  expect(texts.lastIndexOf("clipboard.busy")).toBeLessThan(texts.lastIndexOf("network"));
  await opened.press("role:button[Clear log]");
  await opened.waitFor("text:Nothing raised yet.");
});

test("a_test_panic_writes_a_crash_report_and_the_app_runs_on", async () => {
  const opened = await openErrors({
    modules: { process: { "default.dataDir": "/errors" }, "starter-native": crashStub() },
  });
  await opened.waitFor("text:/^No crash reports on this device\\.$/");
  await opened.press("role:button[Trigger test panic]");
  await opened.waitFor("text:/^[1-9][0-9]* crash reports on this device \\(see Diagnostics\\)\\.$/");
  await opened.waitFor("text:Test panic on a background thread");
  await opened.press("role:button[Network error]");
  await opened.waitFor("role:alert >> text:Could not reach the server");
});

test("divide_by_zero_and_out_of_bounds_are_caught_by_the_boundary", async () => {
  const opened = await openErrors();
  await opened.waitFor("text:Price: $12.00");
  await opened.press("role:button[Divide by zero]");
  await opened.waitFor("id:errors-fallback >> text:/attempt to divide by zero/");
  await opened.press("role:button[Reset the widget]");
  await opened.waitFor("text:Price: $12.00");
  await opened.press("role:button[Index out of bounds]");
  await opened.waitFor("id:errors-fallback >> text:/index out of bounds: the len is 1 but the index is 3/");
  await opened.press("role:button[Reset the widget]");
  await opened.waitFor("text:Price: $12.00");
});

test("a_missing_file_shows_an_app_error_and_its_os_cause", async () => {
  const opened = await openErrors({
    modules: {
      process: { "default.dataDir": "/errors" },
      "fs/promises": {
        readFile: (path: string) => {
          expect(path).toBe("/errors/nsh-starter-error-playground/missing-settings.json");
          throw new Error(`ENOENT: no such file or directory, open '${path}'`);
        },
      },
    },
  });
  await opened.waitFor("text:Nothing read yet.");
  await opened.press("role:button[Read a missing file]");
  await opened.waitFor("id:errors-fs-chain >> text:Could not load the saved settings");
  await opened.waitFor("id:errors-fs-chain >> text:settings.load");
  await opened.waitFor("id:errors-fs-chain >> text:entity not found");
  await opened.waitFor("id:errors-fs-chain >> text:/^Context: while reading .*missing-settings\\.json$/");
});

test("a_render_error_swaps_the_page_and_reload_brings_it_back", async () => {
  const opened = await openErrors();
  await opened.waitFor("text:The page renders.");
  await opened.press("role:button[Break the page]");
  await opened.waitFor("id:errors-render-page >> text:This page could not render");
  await opened.waitFor("text:/section that does not exist/");
  expect(opened.count("text:Price: $12.00")).toBe(0);
  await opened.press("role:button[Reload page]");
  await opened.waitFor("text:The page renders.");
  await opened.waitFor("text:Price: $12.00");
  expect(opened.count("id:errors-render-page")).toBe(0);
});

test("pure: backoff doubles from half a second", () => {
  const waits = [1, 2, 3, 4].map((n) => backoff(n));
  expect(waits).toEqual([500, 1000, 2000, 4000]);
  expect(ATTEMPTS).toBe(4);
});

test("pure: each fault is a real throw and none prices", () => {
  expect(price("none")).toBe("Price: $12.00");
  expect(() => price("divideByZero")).toThrow("attempt to divide by zero");
  expect(() => price("outOfBounds")).toThrow("index out of bounds: the len is 1 but the index is 3");
  expect(() => price("missingField")).toThrow("missing field `price`");
});

test("pure: the cause line follows the chain inward", () => {
  expect(causeLine(chainOf(exportFailure()))).toBe("storage: The app's storage is full ← io: No space left on device");
});

test("pure: emails need an at and a dotted domain", () => {
  expect(emailProblem("")).not.toBeNull();
  expect(emailProblem("ada")).not.toBeNull();
  expect(emailProblem("ada@local")).not.toBeNull();
  expect(emailProblem(" ada@example.com ")).toBeNull();
});

test("pure: ages are whole years in range", () => {
  expect(ageProblem("0")).not.toBeNull();
  expect(ageProblem("12.5")).not.toBeNull();
  expect(ageProblem("121")).not.toBeNull();
  expect(ageProblem("34")).toBeNull();
});

test("pure: a missing file is an app error caused by the os", async () => {
  const error = await loadSettings(missingPath() ?? "/nonexistent-data/missing-settings.json").then(
    () => null,
    (failure: { code: string; cause?: unknown }) => failure,
  );
  expect(error).not.toBeNull();
  const chain = chainOf(error as never).map((link) => link.code);
  expect(chain).toEqual(["settings.load", "io"]);
});

test("errors_sections_sit_in_two_columns_and_stack_when_narrow", async () => {
  const wide = await openErrors({ platform: "macos", width: 1400, height: 900 });
  const left = wide.layout("id:errors-left")!;
  const right = wide.layout("id:errors-right")!;
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
  expect(right.y).toBe(left.y);
  expect(right.width).toBeCloseTo(left.width, 0);
  await wide.dispose();

  const narrow = await openErrors({ platform: "android", width: 390, height: 800 });
  const top = narrow.layout("id:errors-left")!;
  const below = narrow.layout("id:errors-right")!;
  expect(below.x).toBe(top.x);
  expect(below.y).toBeGreaterThanOrEqual(top.y + top.height);
  expect(top.x + top.width).toBeLessThanOrEqual(390);
});

test("a_button_has_its_status_beside_it", async () => {
  const opened = await openErrors({ platform: "macos", width: 1400, height: 900 });
  const button = opened.layout("role:button[Read a missing file]")!;
  const status = opened.layout("text:Nothing read yet.")!;
  expect(status.x).toBeGreaterThan(button.x + button.width);
  expect(status.y).toBeLessThan(button.y + button.height);
  const count = opened.layout("text:0 entries")!;
  const clear = opened.layout("role:button[Clear log]")!;
  expect(clear.x - (count.x + count.width)).toBeLessThan(40);
});
