import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

async function runFor(app: Awaited<ReturnType<typeof openHarness>>, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock?.runFor(Math.min(250, left));
}

test("task_manager_cancel", async () => {
  const app = await openHarness({});
  await app.press("id:b-sample");
  await waitRow(app, "tasks", /#(\d+) sample running/);
  await app.press("id:b-cancel");
  await waitRow(app, "tasks", /#(\d+) sample cancelled/);
  const ticksAtCancel = (row(app, "events").match(/sample tick/g) ?? []).length;
  await runFor(app, 6_000);
  expect((row(app, "events").match(/sample tick/g) ?? []).length).toBe(ticksAtCancel);
  expect(row(app, "tasks").match(/#\d+ sample (done|running)/)).toBeNull();
  expect(row(app, "tasks").match(/#\d+ sample cancelled/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
});

test("task_manager_runs_to_done_and_drains", async () => {
  const app = await openHarness({});
  await app.press("id:b-sample");
  await runFor(app, 6_000);
  await waitRow(app, "tasks", /sample done/);
  await app.press("id:b-sample");
  await app.press("id:b-sample");
  await app.press("id:b-cancel-all");
  await runFor(app, 6_000);
  expect(row(app, "tasks").match(/#\d+ sample running/)).toBeNull();
  expect(row(app, "tasks").match(/#\d+ sample cancelled/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
});

test("a_task_outlives_the_screen_that_started_it", async () => {
  const app = await openHarness({});
  await app.press("id:b-sample");
  await waitRow(app, "tasks", /#\d+ sample running/);
  await app.press("id:b-open-items");
  await runFor(app, 6_000);
  await app.press("id:b-open-home");
  await waitRow(app, "tasks", /#\d+ sample done/);
});

test("the_task_log_keeps_fifty_and_drops_the_oldest_finished", async () => {
  const app = await openHarness({});
  await app.press("id:b-sample");
  await runFor(app, 6_000);
  for (let i = 0; i < 55; i += 1) await app.press("id:b-sample");
  await waitRow(app, "tasks", /running/);
  const rows = row(app, "tasks").split("|");
  expect(rows.length).toBe(50);
  expect(rows[0].endsWith("running")).toBe(true);
});
