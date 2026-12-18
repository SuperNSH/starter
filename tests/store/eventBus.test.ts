import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

test("topics_are_stable_names", async () => {
  const app = await openHarness({});
  expect(row(app, "bus").split("|").slice(0, 4).join("|")).toBe("app.error|app.config|app.first-run|app.task");
});

test("event_bus_ordering", async () => {
  const app = await openHarness({});
  await app.press("id:b-publish");
  await waitRow(app, "events", /first\|second\|third$/);
});

test("a_subscription_hears_only_what_comes_after_it", async () => {
  const app = await openHarness({});
  await app.press("id:b-publish");
  await app.press("id:b-subscribe");
  await app.press("id:b-publish");
  await waitRow(app, "note", /^heard first,second,third$/);
  expect(row(app, "events").endsWith("first|second|third|first|second|third")).toBe(true);
  expect(row(app, "bus").split("|").slice(4).join("|")).toBe("tick|true");
});

test("the_log_keeps_the_last_hundred_events", async () => {
  const app = await openHarness({});
  await app.press("id:b-publish-many");
  await waitRow(app, "events", /e119$/);
  const payloads = row(app, "events").split("|");
  expect(payloads.length).toBe(100);
  expect(payloads[0]).toBe("e20");
});
