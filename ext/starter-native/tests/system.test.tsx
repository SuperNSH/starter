import { expect, open, test } from "nsh/test";
import { System } from "starter-native";
import type { App } from "nsh/test";

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

function count(app: App, label: string): number {
  const line = app.texts().find((text) => text.startsWith(label + ":"));
  return Number(line?.slice(label.length + 1) ?? -1);
}

test("the_live_reading_ticks_every_second_on_the_manual_clock", async () => {
  const app = await open("./system_app.tsx", { clock: {}, platform: "macos" });
  expect(count(app, "ticks")).toBe(1);
  await runFor(app, 1000);
  expect(count(app, "ticks")).toBe(2);
  await runFor(app, 1000);
  expect(count(app, "ticks")).toBe(3);
});

test("the_live_metrics_arrive_every_half_second_where_they_are_read", async () => {
  const app = await open("./system_app.tsx", { clock: {}, platform: "macos" });
  app.clock!.pause();
  for (let round = 0; round < 6; round++) {
    await app.wait(600);
    await app.clock!.runFor(500);
  }
  if (System.METRICS_SUPPORTED) expect(count(app, "samples")).toBeGreaterThanOrEqual(3);
  else expect(count(app, "samples")).toBe(0);
});
