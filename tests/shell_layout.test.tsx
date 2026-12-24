import { expect, open, test, type App } from "nsh/test";
import { page as pageOf, sidebarSections } from "../src/app/pages";
import { PANE_INSET, PANE_RADIUS } from "../src/ui/Glass";
import { sidebarKeyOn } from "../src/shell/host";

const PANE = "id:shell-pane";
const SIDEBAR = "id:shell-sidebar";
const TINT = "id:shell-tint";
const WINDOW_WIDTH = 1280;
const WINDOW_HEIGHT = 800;
const SIDEBAR_WIDTH = 232;
const WAIT = 5000;

function start(version: string | null = null): Promise<App> {
  const modules = version === null ? null : { nsh: { platform: { name: "macos", os: "macos", version, desktop: true, idiom: "desktop", catalyst: false } } };
  return open("..", { clock: { time: 0 }, width: WINDOW_WIDTH, height: WINDOW_HEIGHT, platform: "macos", modules });
}

async function openSettings(app: App): Promise<void> {
  await app.waitFor("id:nav-settings");
  await app.press("id:nav-settings");
  await app.waitFor("id:settings-pane-compact");
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

test("the_comfortable_pane_is_inset_by_default", async () => {
  const app = await start();
  await app.waitUntil(() => app.layout(PANE) !== null, { timeout: WAIT });
  const pane = app.layout(PANE);
  expect(pane).not.toBeNull();
  expect(near(pane?.x ?? -1, SIDEBAR_WIDTH + PANE_INSET)).toBe(true);
  expect(near(pane?.y ?? -1, PANE_INSET)).toBe(true);
  expect(near(pane?.width ?? -1, WINDOW_WIDTH - SIDEBAR_WIDTH - 2 * PANE_INSET)).toBe(true);
  const style = app.viewStyle(PANE);
  expect(style?.cornerRadii?.every((r) => near(r, PANE_RADIUS))).toBe(true);
});

test("the_compact_pane_is_edge_to_edge", async () => {
  const app = await start();
  await openSettings(app);
  await app.press("id:settings-pane-compact");
  await app.waitUntil(() => near(app.layout(PANE)?.y ?? -1, 0), { timeout: WAIT });
  const pane = app.layout(PANE);
  expect(near(pane?.x ?? -1, SIDEBAR_WIDTH)).toBe(true);
  expect(near(pane?.width ?? -1, WINDOW_WIDTH - SIDEBAR_WIDTH)).toBe(true);
  expect(near(pane?.height ?? -1, WINDOW_HEIGHT)).toBe(true);
});

test("the_sidebar_is_on_the_left_by_default", async () => {
  const app = await start();
  await app.waitUntil(() => app.layout(SIDEBAR) !== null, { timeout: WAIT });
  expect(near(app.layout(SIDEBAR)?.x ?? -1, 0)).toBe(true);
});

test("the_sidebar_moves_to_the_right_and_the_pane_follows", async () => {
  const app = await start();
  await openSettings(app);
  await app.press("id:settings-sidebar-right");
  await app.waitUntil(() => near(app.layout(SIDEBAR)?.x ?? -1, WINDOW_WIDTH - SIDEBAR_WIDTH), { timeout: WAIT });
  const pane = app.layout(PANE);
  expect(near(pane?.x ?? -1, PANE_INSET)).toBe(true);
  expect(near((pane?.x ?? 0) + (pane?.width ?? 0), WINDOW_WIDTH - SIDEBAR_WIDTH - PANE_INSET)).toBe(true);
});

test("the_sidebar_on_the_right_keeps_a_compact_pane_edge_to_edge", async () => {
  const app = await start();
  await openSettings(app);
  await app.press("id:settings-sidebar-right");
  await app.press("id:settings-pane-compact");
  await app.waitUntil(() => near(app.layout(PANE)?.x ?? -1, 0), { timeout: WAIT });
  expect(near(app.layout(PANE)?.width ?? -1, WINDOW_WIDTH - SIDEBAR_WIDTH)).toBe(true);
});

const RAIL_WIDTH = 52;
const NATURAL_MS = 250;
const SNAPPY_MS = 150;

const ASKED = "shell.test.layout-animations";
const FRAME = 16;

function asked(app: App): string[] {
  const raw = app.storage()[ASKED] ?? "";
  return raw === "" ? [] : raw.split(",");
}

async function collapseWith(style: "off" | "snappy" | "natural"): Promise<string> {
  const app = await open("./fixtures/shell/app_motion.tsx", { clock: { time: 0 }, width: WINDOW_WIDTH, height: WINDOW_HEIGHT, platform: "macos" });
  await openSettings(app);
  await app.press(`id:settings-animation-${style}`);
  const before = asked(app).length;
  await app.press("id:sidebar-rail-toggle");
  await app.waitUntil(() => app.layout(SIDEBAR)?.width === RAIL_WIDTH, { timeout: WAIT });
  await app.clock?.runFor(FRAME);
  return asked(app).slice(before).join(",");
}

test("the_motion_off_collapses_the_sidebar_without_an_animation", async () => {
  expect(await collapseWith("off")).toBe("");
});

test("the_natural_motion_animates_the_collapse_over_its_duration", async () => {
  expect(await collapseWith("natural")).toBe(String(NATURAL_MS));
});

test("the_snappy_motion_animates_the_collapse_sooner", async () => {
  expect(await collapseWith("snappy")).toBe(String(SNAPPY_MS));
});

async function hideAndShowWith(style: "off" | "natural"): Promise<string> {
  const app = await open("./fixtures/shell/app_motion.tsx", { clock: { time: 0 }, width: WINDOW_WIDTH, height: WINDOW_HEIGHT, platform: "macos" });
  await openSettings(app);
  await app.press(`id:settings-animation-${style}`);
  const before = asked(app).length;
  await app.keyboard.press(sidebarKeyOn("macos"));
  await app.waitUntil(() => app.layout(SIDEBAR) === null, { timeout: WAIT });
  await app.clock?.runFor(FRAME);
  await app.keyboard.press(sidebarKeyOn("macos"));
  await app.waitUntil(() => app.layout(SIDEBAR) !== null, { timeout: WAIT });
  await app.clock?.runFor(FRAME);
  return asked(app).slice(before).join(",");
}

test("hiding_and_showing_the_sidebar_animates_both_ways", async () => {
  expect(await hideAndShowWith("natural")).toBe(`${NATURAL_MS},${NATURAL_MS}`);
});

test("the_motion_off_hides_and_shows_the_sidebar_without_an_animation", async () => {
  expect(await hideAndShowWith("off")).toBe("");
});

test("the_tint_switch_reaches_the_shell_root", async () => {
  const app = await start("26.0");
  await openSettings(app);
  await app.press("id:settings-scheme-dark");
  await app.press("id:settings-style-glass");
  await app.waitUntil(() => app.count(TINT) === 2, { timeout: WAIT });
  await app.press("id:settings-tint");
  await app.waitUntil(() => app.count(TINT) === 0, { timeout: WAIT });
  await app.press("id:settings-tint");
  await app.waitUntil(() => app.count(TINT) === 2, { timeout: WAIT });
});

test("the_sidebar_lists_the_pages_under_their_sections", async () => {
  const app = await start();
  await app.waitFor("id:nav-settings");
  let floor = -1;
  for (const section of sidebarSections()) {
    if (section.titleKey !== null) {
      const id = section.titleKey.slice(section.titleKey.lastIndexOf(".") + 1);
      const label = app.layout(`id:sidebar-section-${id}`);
      expect((label?.y ?? -1) > floor).toBe(true);
      floor = label?.y ?? floor;
    }
    for (const route of section.routes) {
      const row = app.layout(`id:nav-${pageOf(route).key}`);
      expect((row?.y ?? -1) > floor).toBe(true);
      floor = row?.y ?? floor;
    }
  }
  expect(app.count("id:sidebar-rail-toggle")).toBe(1);
  expect(app.count("id:sidebar-hide")).toBe(0);
  await app.press("id:sidebar-rail-toggle");
  await app.waitUntil(() => app.layout(SIDEBAR)?.width === RAIL_WIDTH, { timeout: WAIT });
  expect(app.count("id:sidebar-section-graphics")).toBe(0);
  expect(app.viewStyle("id:nav-home")!.backgroundColor ?? null).toBeNull();
});
