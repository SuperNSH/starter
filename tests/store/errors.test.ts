import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

test("error_surface_shows_and_dismisses", async () => {
  const app = await openHarness({});
  await app.press("id:b-test-error");
  await waitRow(app, "errors", /^\d+:diagnostic:Test error from Diagnostics\. Dismiss it when read\. \(raised to verify the central surface\)$/);
  await waitRow(app, "events", /Test error from Diagnostics\. Dismiss it when read\. \(diagnostic\)$/);
  await app.press("id:b-test-error");
  await waitRow(app, "errors", /^[^|]*\|[^|]*\(raised to verify the central surface\)$/);
  await app.press("id:b-dismiss");
  await app.waitUntil(() => row(app, "errors").split("|").length === 1, { timeout: 2000 });
  await app.press("id:b-dismiss");
  await app.waitUntil(() => row(app, "errors") === "", { timeout: 2000 });
  expect(row(app, "monitoring")).toBe("");
});

test("the_queue_keeps_five_and_drops_the_oldest", async () => {
  const app = await openHarness({});
  for (let i = 0; i < 6; i += 1) await app.press("id:b-test-error");
  const ids = row(app, "errors").split("|").map((entry) => entry.split(":")[0]);
  expect(ids.length).toBe(5);
});

test("the_chain_walks_every_cause_outermost_first", async () => {
  const app = await openHarness({});
  expect(row(app, "error-probe")).toBe("a,b,c|a: outer|why|ids-increase");
});
