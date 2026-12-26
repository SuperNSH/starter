import { expect, open, test, type App, type ViewStyle } from "nsh/test";
import { GROUND_CLEAR, GROUND_LINUX, GROUND_MAC, GROUND_LINUX_BLURRED, PANE_INSET, PANE_RADIUS, POPUP_FROST } from "../src/ui/Glass";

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
const ROW = 8;

type Os = "linux" | "windows" | "macos" | "android" | "web";

function start(os: Os, stored: Record<string, string> = {}, version: string | null = null, wide = true, colorScheme: "dark" | "light" = "dark"): Promise<App> {
  // why: headless reports platform.version "0.0" and the macOS glass paths are gated on 26, so a test names the version.
  const modules = version === null ? null : { nsh: { platform: { name: os, os, version, desktop: wide, idiom: wide ? "desktop" : "pad", catalyst: false } } };
  return open("..", { clock: { time: 0 }, width: WINDOW_WIDTH, height: WINDOW_HEIGHT, platform: os, colorScheme, storage: stored, modules });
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

async function setStyle(app: App, name: "Classic" | "Glass" | "Transparent" | "Solid"): Promise<void> {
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

test("solid_keeps_the_window_opaque", async () => {
  for (const os of ["linux", "windows"] as const) {
    const app = await start(os, { "app.config": '{"schema_version":2,"interface_style":"solid"}' });
    expect(alpha(app.viewStyle(ROOT))).toBe(1);
    expect(alpha(app.viewStyle(SIDEBAR))).toBe(1);
    expect(alpha(app.viewStyle(HEADER))).toBe(0);
    expect(app.shows(EDGE)).toBe(true);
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
  await app.press("id:nav-diagnostics");
  await app.press("id:sidebar-settings");
  await app.waitFor(STYLE);
  await app.waitUntil(
    () => {
      const style = app.viewStyle("id:nav-diagnostics");
      return style !== null && every(style.cornerRadii, CAPSULE) && alpha(style) === 0;
    },
    { timeout: WAIT },
  );

  await setStyle(app, "Solid");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 1);
  expect(alpha(app.viewStyle(HEADER))).toBe(0);
  expect(app.shows(EDGE)).toBe(true);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });
  await app.waitUntil(
    () => {
      const style = app.viewStyle("id:nav-diagnostics");
      return style !== null && every(style.cornerRadii, ROW) && every(style.borderWidths ?? [0], 0) && alpha(style) > 0;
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
  await app.press("id:nav-diagnostics");
  await app.press("id:sidebar-settings");
  await app.waitFor(STYLE);
  await app.waitUntil(
    () => {
      const style = app.viewStyle("id:nav-diagnostics");
      return style !== null && every(style.cornerRadii, CAPSULE) && every(style.borderWidths, 1) && alpha(style) > 0;
    },
    { timeout: WAIT },
  );
  await setStyle(app, "Solid");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await setStyle(app, "Glass");
  await waitAlpha(app, ROOT, (a) => a < 1);
});

test("windows_opens_on_acrylic_under_a_wash_that_follows_the_setting", async () => {
  const app = await start("windows");
  await waitAlpha(app, ROOT, (a) => a < 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 0);

  await setStyle(app, "Solid");
  await waitAlpha(app, ROOT, (a) => a === 1);
  expect(paneCard(app.viewStyle(PANE))).toBe(true);

  await setStyle(app, "Glass");
  await waitAlpha(app, ROOT, (a) => a < 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  expect(alpha(app.viewStyle(HEADER))).toBe(0);
  expect(app.shows(EDGE)).toBe(true);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });

  await setStyle(app, "Solid");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await waitPane(app, PANE_INSET);
  await app.waitUntil(() => paneCard(app.viewStyle(PANE)), { timeout: WAIT });
});

test("glass_frosts_the_palette_on_android_and_bends_it_on_the_web", async () => {
  for (const os of ["android", "web"] as const) {
    const app = await start(os, {}, os === "android" ? "36" : null, false);
    await setStyle(app, "Classic");
    await app.keyboard.press("mod+k");
    await app.waitFor(PALETTE);
    expect(near(alpha(app.viewStyle(PALETTE)), Math.round(POPUP_FROST * 255) / 255)).toBe(true);
    await app.keyboard.press("mod+k");
    await app.waitFor(PALETTE, { state: "gone", timeout: WAIT });

    await setStyle(app, "Glass");
    await app.keyboard.press("mod+k");
    await app.waitFor(PALETTE);
    if (os === "web") {
      await app.waitFor(`${PALETTE} >> id:web-lens`);
      expect(alpha(app.viewStyle(PALETTE))).toBe(0);
    } else {
      await app.waitUntil(() => {
        const style = app.viewStyle(PALETTE);
        return style !== null && alpha(style) < 1 && alpha(style) > 0;
      }, { timeout: WAIT });
    }
    expect(alpha(app.viewStyle(ROOT))).toBe(1);
    expect(paneCard(app.viewStyle(PANE))).toBe(true);
  }
});

test("settings_on_the_web_are_one_sheet_of_glass_and_a_solid_page_in_solid", async () => {
  for (const scheme of ["dark", "light"] as const) {
    const app = await start("web", {}, null, true, scheme);
    await app.press("id:sidebar-settings");
    await app.waitFor("id:settings-card >> id:web-lens");
    expect(alpha(app.viewStyle("id:settings-card"))).toBe(0);
    expect(alpha(app.viewStyle("id:settings-detail"))).toBe(0);
    const card = app.layout("id:settings-card")!;
    const close = app.layout("id:settings-close")!;
    const group = app.layout("id:settings-appearance")!;
    expect(near(close.x + close.width, group.x + group.width)).toBe(true);
    expect(close.x).toBeGreaterThan(card.x + card.width / 2);
    await app.press(`${STYLE} >> role:radio[Solid]`);
    await app.waitFor("id:settings-card >> id:web-lens", { state: "gone", timeout: WAIT });
    expect(alpha(app.viewStyle("id:settings-detail"))).toBe(1);
  }
});

test("the_style_note_says_what_light_mode_shows_on_each_platform", async () => {
  const web = await start("web", {}, null, true, "light");
  await web.press("id:sidebar-settings");
  await web.waitFor("id:settings-style-note");
  expect(web.texts()).toContain("Liquid Glass where the system draws it, and a close match everywhere else.");
  await web.press(`${STYLE} >> role:radio[Classic]`);
  await web.waitFor("text:Light mode shows Glass or Solid. Other styles show in dark mode.");
  const linux = await start("linux", {}, null, true, "light");
  await linux.press("id:nav-settings");
  await linux.waitFor("text:Light mode is always solid. The style shows in dark mode.");
});

test("the_stored_style_beats_the_system_default", async () => {
  const solid = { "app.config": '{"schema_version":2,"interface_style":"solid"}' };
  const mac = await start("macos", solid);
  expect(alpha(mac.viewStyle(ROOT))).toBe(1);
  expect(alpha(mac.viewStyle(SIDEBAR))).toBe(1);

  const win = await start("windows", solid);
  expect(alpha(win.viewStyle(ROOT))).toBe(1);
  expect(alpha(win.viewStyle(SIDEBAR))).toBe(1);
});

test("linux_opens_translucent_and_follows_the_setting", async () => {
  const app = await start("linux");
  await waitAlpha(app, ROOT, (a) => near(a, Math.round(GROUND_LINUX * 255) / 255));
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  await setStyle(app, "Solid");
  await waitAlpha(app, ROOT, (a) => a === 1);
  await waitAlpha(app, SIDEBAR, (a) => a === 1);
});

test("linux_is_clearer_when_the_desktop_blurs_behind_the_window", async () => {
  const app = await open("..", { clock: { time: 0 }, width: WINDOW_WIDTH, height: WINDOW_HEIGHT, platform: "linux", colorScheme: "dark", modules: { "starter-native": { "Native.windowBlurs": () => true } } as never });
  await waitAlpha(app, ROOT, (a) => near(a, Math.round(GROUND_LINUX_BLURRED * 255) / 255));
});

test("light_mode_stays_solid_even_when_glass_is_chosen", async () => {
  for (const os of ["macos", "windows", "linux"] as const) {
    const app = await start(os, { "app.config": '{"schema_version":2,"interface_style":"glass"}' }, os === "macos" ? "26.0" : null, true, "light");
    expect(alpha(app.viewStyle(ROOT))).toBe(1);
    expect(alpha(app.viewStyle(SIDEBAR))).toBe(1);
  }
});

test("high_contrast_forces_solid", async () => {
  const highContrast = { "app.config": '{"schema_version":2,"palette":"high-contrast","interface_style":"glass"}' };
  const mac = await start("macos", highContrast);
  expect(alpha(mac.viewStyle(ROOT))).toBe(1);
  await mac.press("id:page-settings");
  await mac.waitFor("id:settings-appearance");
  expect(mac.accessibility(`${STYLE} >> role:radio[Glass]`)?.disabled).toBe(true);

  const linux = await start("linux", highContrast);
  expect(alpha(linux.viewStyle(ROOT))).toBe(1);
  expect(alpha(linux.viewStyle(SIDEBAR))).toBe(1);
});

test("the_header_fade_shows_only_once_the_page_has_scrolled", async () => {
  const app = await start("macos", {}, "26.0");
  await app.press("id:nav-native_vs_app");
  await app.waitFor("id:native-scroll");
  expect(app.viewStyle(EDGE)?.opacity).toBe(0);
  await app.scroll("id:native-scroll", 300);
  await app.waitUntil(() => (app.viewStyle(EDGE)?.opacity ?? 1) === 1, { timeout: WAIT });
  await app.scroll("id:native-scroll", -300);
  await app.waitUntil(() => app.viewStyle(EDGE)?.opacity === 0, { timeout: WAIT });
});

test("a_tinted_glass_button_keeps_its_colour_on_every_desktop", async () => {
  for (const os of ["windows", "linux"] as const) {
    const app = await start(os, { "app.config": '{"schema_version":2,"interface_style":"glass"}' });
    await app.setColorScheme("dark");
    await app.press("id:nav-forms");
    await app.waitFor("id:signup-submit");
    expect(alpha(app.viewStyle("id:signup-submit >> id:liquid-glass"))).toBeGreaterThan(0.9);
  }
});

test("classic_and_transparent_show_the_desktop_without_glass_shapes", async () => {
  const app = await start("macos", {}, "26.0");
  await app.press("id:nav-diagnostics");
  await setStyle(app, "Classic");
  await waitAlpha(app, ROOT, (a) => near(a, Math.round(GROUND_MAC * 255) / 255));
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  expect(every(app.viewStyle("id:nav-diagnostics")?.cornerRadii, ROW)).toBe(true);
  await setStyle(app, "Transparent");
  await waitAlpha(app, ROOT, (a) => near(a, Math.round(GROUND_CLEAR * 255) / 255));
  await waitAlpha(app, SIDEBAR, (a) => a === 0);
  expect(paneCard(app.viewStyle(PANE))).toBe(true);
});

test("the_palette_window_lets_windows_blur_behind_it_and_keeps_linux_solid", async () => {
  const windows = await start("windows", { "app.config": '{"schema_version":2,"interface_style":"glass"}' });
  await windows.keyboard.press("mod+k");
  await windows.waitFor(`${PALETTE} >> id:liquid-glass`);
  expect(alpha(windows.viewStyle(`${PALETTE} >> id:liquid-glass`))).toBe(0);

  const linux = await start("linux", { "app.config": '{"schema_version":2,"interface_style":"glass"}' });
  await linux.keyboard.press("mod+k");
  await linux.waitFor(`${PALETTE} >> id:liquid-glass`);
  expect(alpha(linux.viewStyle(`${PALETTE} >> id:liquid-glass`))).toBeGreaterThan(0.6);
});
