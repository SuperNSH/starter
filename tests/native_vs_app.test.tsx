import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

function appleViews(platform: "macos" | "ios") {
  return { "starter-native": { "Native.onMacOs": platform === "macos", "Native.onIos": platform === "ios" } };
}

async function start(platform: "macos" | "ios" = "macos"): Promise<App> {
  const app = await open("./native_vs_app_app.tsx", { platform, width: 1000, height: 2400, clock: { time: 0 }, modules: appleViews(platform) });
  await app.waitFor("text:Liquid Glass");
  return app;
}

test("the_app_alert_opens_centred_and_cancels", async () => {
  const app = await start();
  await app.press("id:alert-app");
  await app.waitFor("id:alert-save");
  expect(app.shows("id:alert-discard")).toBe(true);
  await app.press("id:alert-cancel");
  await app.waitFor("id:alert-save", { state: "gone" });
});

test("every_comparison_shows_both_sides_but_the_dialog_and_the_sheet", async () => {
  const app = await start();
  const texts = app.texts();
  for (const title of ["Switch", "Checkbox", "Radio group", "Stepper", "Calendar"]) {
    expect(texts).toContain(title);
  }
  const apps = texts.filter((text) => text === "App").length;
  const systems = texts.filter((text) => text === "System").length;
  expect(apps >= 10).toBe(true);
  const appOnly = ["dialog", "sheet"];
  for (const id of appOnly) {
    expect(app.count(`id:compare-${id}-app`)).toBe(1);
    expect(app.count(`id:compare-${id}-system`)).toBe(0);
  }
  expect(apps).toBe(systems + appOnly.length);
});

test("both_sides_share_one_value", async () => {
  const app = await start();
  await app.waitFor("text:on: true");
  expect(app.count("role:switch[Wi-Fi]")).toBe(2);
  await app.press("role:switch[Wi-Fi] >> nth=1");
  await app.waitFor("text:on: false");
  await app.press("role:switch[Wi-Fi] >> nth=0");
  await app.waitFor("text:on: true");
});

test("the_pickers_start_on_the_engines_today", async () => {
  const app = await start();
  const dates = app.texts().filter((text) => text.startsWith("date: 1970-01-01")).length;
  expect(dates).toBe(2);
});

test("the_starter_default_badge_follows_the_mix_table", async () => {
  const mac = await start("macos");
  for (const id of ["buttons-app", "switch-system", "checkbox-app", "radio-app", "segmented-app", "tabs-app", "select-system", "slider-system", "progress-app", "stepper-app", "date-app", "time-app", "color-system", "alert-system", "dialog-app", "sheet-app", "action_sheet-app"]) {
    expect(mac.count(`id:compare-${id}-default`)).toBe(1);
  }
  expect(mac.count("id:compare-slider-app-default")).toBe(0);
  expect(mac.count("id:compare-checkbox-system-default")).toBe(0);
  expect(mac.count("id:compare-switch-app-default")).toBe(0);
  const ios = await start("ios");
  for (const id of ["switch-system", "segmented-system", "select-system", "stepper-system", "date-system", "time-system", "fields-app", "alert-system", "action_sheet-system"]) {
    expect(ios.count(`id:compare-${id}-default`)).toBe(1);
  }
  expect(ios.count("id:compare-switch-app-default")).toBe(0);
  expect(ios.count("id:compare-sheet-system")).toBe(1);
});

test("lone_app_cards_share_a_row_and_the_colour_stops_at_a_field", async () => {
  const web = await open("./native_vs_app_app.tsx", { platform: "web", width: 1512, height: 2400, clock: { time: 0 }, modules: { "starter-native": { "Native.onMacOs": false, "Native.onIos": false, "Native.windowBlurs": false } } });
  await web.waitFor("text:Liquid Glass");
  const left = web.layout("id:compare-switch-app")!;
  const right = web.layout("id:compare-checkbox-app")!;
  expect(right.y).toBe(left.y);
  expect(right.x).toBeGreaterThan(left.x + left.width);
  const mac = await open("./native_vs_app_app.tsx", { platform: "macos", width: 1512, height: 2400, clock: { time: 0 }, modules: appleViews("macos") });
  await mac.waitFor("text:Liquid Glass");
  expect(mac.layout("id:color-app")!.width).toBeLessThanOrEqual(360);
  expect(mac.layout("id:compare-checkbox-app")!.y).toBeGreaterThan(mac.layout("id:compare-switch-app")!.y);
});
