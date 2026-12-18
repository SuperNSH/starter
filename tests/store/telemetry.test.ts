import { expect, test } from "nsh/test";
import { openHarness, row, stored, waitRow } from "./read";

const OK = { "POST https://httpbin.org/ok/v1/logs": { status: 200, body: "{}" } };
const FAIL = { "POST https://httpbin.org/fail/v1/logs": { error: "refused by the test" } };

async function runFor(app: Awaited<ReturnType<typeof openHarness>>, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock?.runFor(Math.min(250, left));
}

test("telemetry_modes_gate_and_export", async () => {
  const local = await openHarness({ "app.config": '{"schema_version":2,"display_name":"Ada","telemetry_mode":"local"}' });
  expect(row(local, "telemetry")).toMatch(/^local\|/);
  await local.press("id:b-telemetry-test");
  await waitRow(local, "recent", /^test_event/);
  expect(row(local, "telemetry")).toContain("0 queued, 0 sent");

  const remote = await openHarness(
    { "app.config": '{"schema_version":2,"telemetry_mode":"remote","telemetry_endpoint":"https://httpbin.org/ok"}' },
    { network: OK },
  );
  await remote.press("id:b-telemetry-test");
  await waitRow(remote, "telemetry", /^[^|]*\|[^|]*\|[1-9]\d* queued, 0 sent\|/);
  expect(remote.requests().filter((request) => request.url.startsWith("https://httpbin.org/ok")).length).toBe(0);
  await runFor(remote, 6_000);
  await remote.press("id:b-telemetry-refresh");
  await waitRow(remote, "telemetry", /^[^|]*\|[^|]*\|0 queued, [1-9]\d* sent\|/);
  const posted = remote.requests().filter((request) => request.url.startsWith("https://httpbin.org/ok"));
  expect(posted[0]?.url).toBe("https://httpbin.org/ok/v1/logs");
  expect(posted[0]?.body ?? "").toContain("resourceLogs");
  expect(posted[0]?.body ?? "").toContain("test_event");

  const failing = await openHarness(
    { "app.config": '{"schema_version":2,"telemetry_mode":"remote","telemetry_endpoint":"https://httpbin.org/fail"}' },
    { network: FAIL },
  );
  await failing.press("id:b-telemetry-test");
  await failing.press("id:b-telemetry-flush");
  await waitRow(failing, "telemetry", /queued, 0 sent\|.*refused by the test/);

  const off = await openHarness({});
  expect(row(off, "telemetry")).toMatch(/^off\|/);
  await off.press("id:b-telemetry-test");
  await waitRow(off, "telemetry", /0 queued, 0 sent/);
  expect(row(off, "recent")).not.toContain("test_event");
});

test("a_full_batch_flushes_at_once", async () => {
  const app = await openHarness(
    { "app.config": '{"schema_version":2,"telemetry_mode":"remote","telemetry_endpoint":"https://httpbin.org/ok"}' },
    { network: OK },
  );
  for (let i = 0; i < 20; i += 1) await app.press("id:b-telemetry-test");
  await app.waitUntil(() => app.requests().some((request) => request.url === "https://httpbin.org/ok/v1/logs"), { timeout: 1000 });
  expect(row(app, "telemetry")).toContain("0 queued, ");
});

test("encodes_a_batch_as_otlp_logs", async () => {
  const app = await openHarness({});
  expect(row(app, "otlp")).toBe("2000000|page_open|depth|1|app|http://c:4318/v1/logs");
});

test("the_mode_is_saved_with_the_config", async () => {
  const app = await openHarness({});
  await app.press("id:b-telemetry-local");
  await app.waitUntil(() => stored(app, "app.config").includes('"telemetry_mode":"local"'), { timeout: 5000 });
  expect(row(app, "config").split("|")[5]).toBe("local");
});
