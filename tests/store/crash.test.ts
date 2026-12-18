import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

const OK = { "POST https://httpbin.org/ok": { status: 200, body: "{}" } };
const FAIL = { "POST https://httpbin.org/fail": { error: "refused by the test" } };
const DIR = `/crash-test-${Date.now()}`;

function config(endpoint: string): string {
  return `{"schema_version":2,"display_name":"Ada","crash_report_endpoint":"${endpoint}"}`;
}

async function launch(document: string, network: Record<string, unknown>): Promise<Awaited<ReturnType<typeof openHarness>>> {
  return openHarness({ "app.config": document, "test.dataDir": DIR }, { network });
}

async function runFor(app: Awaited<ReturnType<typeof openHarness>>, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock?.runFor(Math.min(250, left));
}

test("scrubs_the_home_directory", async () => {
  const app = await openHarness({});
  expect(row(app, "crash-probe").split("|").slice(0, 2).join("|")).toBe("~/src/main.rs:1:1|/x");
});

test("crash_reports_across_launches", async () => {
  const first = await launch(config(""), {});
  await first.press("id:b-crash-earlier");
  await waitRow(first, "crash", /^1 waiting\|/);
  expect(row(first, "crash-ids")).toMatch(/@Earlier crash@main@1\.0$/);
  await first.press("id:b-crash-delete-first");
  await waitRow(first, "crash", /^0 waiting\|/);
  await first.press("id:b-crash-panic");
  await waitRow(first, "crash", /^1 waiting\|/);
  const ids = row(first, "crash-ids");
  expect(ids).toContain("Test panic from the app (background thread)@crash-test@1.1.0");
  const panicId = ids.split("@")[0];
  expect(panicId).toMatch(/^crash-\d+-\d+-\d+$/);
  await first.press("id:b-crash-upload");
  await waitRow(first, "crash", /No endpoint set: reports stay on this device$/);
  await first.press("id:b-crash-delete-bad");
  await waitRow(first, "crash", /^1 waiting\|/);

  const failing = await launch(config("https://httpbin.org/fail"), FAIL);
  await waitRow(failing, "crash", /^1 waiting\|/);
  await failing.press("id:b-crash-upload");
  await waitRow(failing, "crash", /^1 waiting\|uploading\|attempt 1\|0 uploaded\|refused by the test$/);
  await runFor(failing, 1_100);
  await waitRow(failing, "crash", /attempt 2\|0 uploaded\|refused by the test$/);
  await runFor(failing, 7_000);
  await waitRow(failing, "crash", /^1 waiting\|idle\|attempt 4\|0 uploaded\|refused by the test$/);
  expect(failing.requests().filter((request) => request.url === "https://httpbin.org/fail").length).toBe(4);

  const ok = await launch(config("https://httpbin.org/ok"), OK);
  await waitRow(ok, "crash", /^0 waiting\|[^|]*\|[^|]*\|1 uploaded\|$/);
  const posted = ok.requests().filter((request) => request.url === "https://httpbin.org/ok");
  expect(posted.length).toBe(1);
  expect(posted[0]?.body ?? "").toContain(panicId);
});
