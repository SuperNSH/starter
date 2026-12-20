import { expect, open, test, type App, type ViewStyle } from "nsh/test";
import { PANE_INSET, PANE_RADIUS } from "../src/ui/Glass";

const ROOT = "id:shell-root";
const SIDEBAR = "id:shell-sidebar";
const HEADER = "id:page-header";
const EDGE = "id:page-edge-top";
const PANE = "id:shell-pane";
const PALETTE = "id:palette-card";
const STYLE = "id:settings-interface-style";
const WAIT = 5000;
const SIDEBAR_WIDTH = 232;
const WINDOW_WIDTH = 1280;
const WINDOW_HEIGHT = 800;
const CAPSULE = 15;
const ROW = 6;

type Os = "linux" | "windows" | "macos" | "android" | "web";

function start(os: Os, stored: Record<string, string> = {}, version: string | null = null): Promise<App> {
  // Headless reports platform.version "0.0"; the macOS glass paths are gated on 26, so a test names the version.
  // The stand-in is a whole object (values only), so it names the requested OS too: a spread of the test's own platform would carry its OS.
  const modules = version === null ? null : { nsh: { platform: { name: os, os, version, desktop: true, idiom: "desktop", catalyst: false } } };
  return open("..", { clock: { time: 0 }, width: WINDOW_WIDTH, height: WINDOW_HEIGHT, platform: os, storage: stored, modules });
}

function alpha(style: ViewStyle | null): number {
  const color = style?.backgroundColor;
  if (color === undefined || color === null || color === "transparent") return 0;
  if (color.length === 9) return parseInt(color.slice(7, 9), 16) / 255;
  return 1;
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

function every(values: number[] | null | undefined, expected: number): boolean {
  return values !== null && values !== undefined && values.length > 0 && values.every((v) => near(v, expected));
}

function paneCard(style: ViewStyle | null): boolean {
  if (style === null) return false;
  const edges = style.borderColors ?? [];
  return every(style.cornerRadii, PANE_RADIUS) && every(style.borderWidths, 1) && edges.length > 0 && edges.every((c) => c.slice(7, 9) !== "00") && near(alpha(style), 1);
}

async function waitPane(app: App, inset: number): Promise<void> {
  await app.waitUntil(
    () => {
      const pane = app.layout(PANE);
      if (pane === null) return false;
      const side = SIDEBAR_WIDTH + inset;
      return near(pane.x, side) && near(pane.y, inset) && near(pane.x + pane.width, WINDOW_WIDTH - inset) && near(pane.y + pane.height, WINDOW_HEIGHT - inset);
    },
    { timeout: WAIT },
  );
}

async function setStyle(app: App, name: "Classic" | "Glass"): Promise<void> {
  if (!app.shows(STYLE)) {
    await app.press("id:nav-settings");
    await app.waitFor(STYLE);
  }
  await app.press(`${STYLE} >> role:radio[${name}]`);
}

async function waitAlpha(app: App, testId: string, done: (a: number) => boolean): Promise<void> {
  await app.waitUntil(
    () => {
      const style = app.viewStyle(testId);
      return style !== null && done(alpha(style));
    },
    { timeout: WAIT },
  );
}

test("classic_keeps_the_window_opaque", async () => {
  for (const os of ["linux", "windows"] as const) {
    const app = await start(os);
    expect(alpha(app.viewStyle(ROOT))).toBe(1);
    expect(alpha(app.viewStyle(SIDEBAR))).toBe(1);
    expect(alpha(app.viewStyle(HEADER))).toBe(1);
    expect(app.shows(EDGE)).toBe(false);
    const pane = app.layout(PANE);
    expect(pane).not.toBeNull();
    expect(near((pane as { x: number }).x, SIDEBAR_WIDTH + PANE_INSET)).toBe(true);
    expect(near((pane as { y: number }).y, PANE_INSET)).toBe(true);
    expect(paneCard(app.viewStyle(PANE))).toBe(true);
  }
});

test("macos_opens_transparent_and_from_26_takes_liquid_glass", async () => {
  const app = await start("macos", {}, "26.0");
  await waitAlpha(app, ROOT, (a) => a < 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  expect(alpha(app.viewStyle(HEADER))).toBe(0);
  expect(app.shows(EDGE)).toBe(true);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });
  await app.press("id:nav-settings");
  await app.waitFor(STYLE);
  await app.waitUntil(
    () => {
      const style = app.viewStyle("id:nav-settings");
      return style !== null && every(style.cornerRadii, CAPSULE) && alpha(style) === 0;
    },
    { timeout: WAIT },
  );

  await setStyle(app, "Classic");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 1);
  await waitAlpha(app, HEADER, (a) => a === 1);
  expect(app.shows(EDGE)).toBe(false);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });
  await app.waitUntil(
    () => {
      const style = app.viewStyle("id:nav-settings");
      return style !== null && every(style.cornerRadii, ROW) && every(style.borderWidths ?? [0], 0) && alpha(style) === 1;
    },
    { timeout: WAIT },
  );

  await setStyle(app, "Glass");
  await waitAlpha(app, ROOT, (a) => a < 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });
});

test("macos_before_26_blurs_what_is_behind_the_window", async () => {
  const app = await start("macos", {}, "15.3");
  await waitAlpha(app, ROOT, (a) => a < 1);
  await waitPane(app, PANE_INSET);
  await app.press("id:nav-settings");
  await app.waitFor(STYLE);
  await app.waitUntil(
    () => {
      const style = app.viewStyle("id:nav-settings");
      return style !== null && every(style.cornerRadii, CAPSULE) && every(style.borderWidths, 1) && alpha(style) > 0;
    },
    { timeout: WAIT },
  );
  await setStyle(app, "Classic");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await setStyle(app, "Glass");
  await waitAlpha(app, ROOT, (a) => a < 1);
});

test("windows_glass_is_acrylic_under_a_wash_that_follows_the_setting", async () => {
  const app = await start("windows");
  expect(alpha(app.viewStyle(ROOT))).toBe(1);
  expect(paneCard(app.viewStyle(PANE))).toBe(true);

  await setStyle(app, "Glass");
  await waitAlpha(app, ROOT, (a) => a < 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  expect(alpha(app.viewStyle(HEADER))).toBe(0);
  expect(app.shows(EDGE)).toBe(true);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });

  await setStyle(app, "Classic");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });
});

test("glass_frosts_the_palette_in_app_on_android_and_web", async () => {
  for (const os of ["android", "web"] as const) {
    const app = await start(os);
    await setStyle(app, "Classic");
    await app.keyboard.press("mod+k");
    await app.waitFor(PALETTE);
    expect(alpha(app.viewStyle(PALETTE))).toBe(1);
    await app.keyboard.press("mod+k");
    await app.waitFor(PALETTE, { state: "gone", timeout: WAIT });

    await setStyle(app, "Glass");
    await app.keyboard.press("mod+k");
    await app.waitFor(PALETTE);
    await app.waitUntil(() => {
      const style = app.viewStyle(PALETTE);
      return style !== null && alpha(style) < 1 && alpha(style) > 0;
    }, { timeout: WAIT });
    expect(alpha(app.viewStyle(ROOT))).toBe(1);
    expect(paneCard(app.viewStyle(PANE))).toBe(true);
  }
});

test("the_stored_style_beats_the_system_default", async () => {
  const classic = { "app.config": '{"schema_version":2,"interface_style":"classic"}' };
  const mac = await start("macos", classic);
  expect(alpha(mac.viewStyle(ROOT))).toBe(1);
  expect(alpha(mac.viewStyle(SIDEBAR))).toBe(1);

  const glass = { "app.config": '{"schema_version":2,"interface_style":"glass"}' };
  const win = await start("windows", glass);
  await waitAlpha(win, ROOT, (a) => a < 1);
  await waitPane(win, PANE_INSET);
});

test("high_contrast_forces_classic_and_linux_offers_no_glass", async () => {
  const highContrast = { "app.config": '{"schema_version":2,"palette":"high-contrast","interface_style":"glass"}' };
  const mac = await start("macos", highContrast);
  expect(alpha(mac.viewStyle(ROOT))).toBe(1);
  await mac.press("id:page-settings");
  await mac.waitFor("id:settings-appearance");
  expect(mac.accessibility(`${STYLE} >> role:radio[Glass]`)?.disabled).toBe(true);

  const glass = { "app.config": '{"schema_version":2,"interface_style":"glass"}' };
  const linux = await start("linux", glass);
  expect(alpha(linux.viewStyle(ROOT))).toBe(1);
  expect(alpha(linux.viewStyle(SIDEBAR))).toBe(1);
  await linux.press("id:page-settings");
  await linux.waitFor("id:settings-appearance");
  expect(linux.accessibility(`${STYLE} >> role:radio[Glass]`)?.disabled).toBe(true);
});
