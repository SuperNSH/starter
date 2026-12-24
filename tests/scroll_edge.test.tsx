import { expect, open, test } from "nsh/test";
import type { LayoutTreeNode } from "nsh/test";
import { phoneHeaderFade, STATUS_FULL, STATUS_SHADE } from "../src/shell/PageScreen";
import { EDGE_FULL } from "../src/shell/Sidebar";
import { BLUR_STEPS, blurBands, edgeStrength, FULL_SHARE } from "../src/ui/ScrollEdge";

const PHONE = { width: 402, height: 874 };
const SAFE = { ios: { top: 62, bottom: 34 }, android: { top: 24, bottom: 48 } };

test("the_edge_is_full_for_a_quarter_then_fades_evenly_to_nothing", () => {
  expect(FULL_SHARE).toBe(0.25);
  expect(edgeStrength(0.25)).toBe(1);
  expect(edgeStrength(1)).toBe(0);
  expect(Math.abs(edgeStrength(0.625) - 0.5)).toBeLessThan(0.01);
  for (let at = 0.25; at < 0.999; at += 0.05) {
    const drop = edgeStrength(at) - edgeStrength(Math.min(1, at + 0.05));
    expect(drop).toBeGreaterThan(0);
    expect(drop).toBeLessThan(0.1);
  }
});

test("the_blur_steps_hand_over_with_no_gap_and_never_jump", () => {
  for (const full of [0, FULL_SHARE]) {
    const bands = blurBands(full);
    expect(bands[0].end).toBe(1);
    expect(bands[0].radius).toBeLessThan(1);
    expect(Math.abs(bands[bands.length - 1].whole - full)).toBeLessThan(0.001);
  }
  const bands = blurBands();
  for (let step = 1; step < bands.length; step++) {
    const [weaker, stronger] = [bands[step - 1], bands[step]];
    expect(Math.abs(stronger.end - weaker.whole)).toBeLessThan(0.001);
    expect(stronger.radius / weaker.radius).toBeLessThan(2.1);
    expect(stronger.end - stronger.whole).toBeGreaterThan(0.05);
  }
});

test("a_desktop_page_slides_behind_the_status_bar_and_blurs_only_there", async () => {
  for (const platform of ["macos", "windows", "linux"] as const) {
    const app = await open("..", { clock: { time: 0 }, width: 1100, height: 500, platform });
    await app.waitFor("id:page-edge-foot");
    const foot = app.layout("id:page-edge-foot")!;
    const bar = app.layout("id:status-bar")!;
    const list = app.layout("id:home-scroll")!;
    expect(bar.height).toBe(25);
    expect(foot.height).toBe(platform === "linux" ? 33 : 25);
    expect(foot.y + foot.height).toBe(bar.y + bar.height);
    expect(list.y + list.height).toBe(bar.y + bar.height);
  }
  expect(STATUS_FULL).toBe(0.5);
  expect(STATUS_SHADE).toBe(0.7);
});

test("the_end_of_a_desktop_page_rests_clear_of_the_status_bar", async () => {
  const app = await open("..", { clock: { time: 0 }, width: 1100, height: 500, platform: "macos" });
  await app.waitFor("id:status-bar");
  const last = "text:Open a deep link";
  await app.scroll("id:home-scroll", 5000);
  await app.waitUntil(() => (app.layout(last)?.y ?? 9999) < 500, { timeout: 5000 });
  const row = app.layout(last)!;
  expect(row.y + row.height).toBeLessThanOrEqual(app.layout("id:status-bar")!.y);
});

test("the_music_player_keeps_its_controls_above_the_status_bar", async () => {
  const app = await open("..", { clock: { time: 0 }, width: 1100, height: 700, platform: "macos" });
  await app.waitFor("id:page-music");
  await app.press("id:page-music");
  await app.waitFor("id:music-dock");
  const dock = app.layout("id:music-dock")!;
  const bar = app.layout("id:status-bar")!;
  expect(dock.y + dock.height).toBe(bar.y + bar.height);
  const controls = app.layout("id:music-bar")!;
  expect(controls.y + controls.height).toBe(bar.y);
});

test("phone_edges_reach_past_the_safe_areas_and_rest_content_is_clear", async () => {
  for (const os of ["ios", "android"] as const) {
    const safe = SAFE[os];
    const app = await open("..", { clock: { time: 0 }, ...PHONE, platform: os, safeArea: { ...safe, left: 0, right: 0 } });
    await app.waitFor("id:home-scroll");
    expect(app.viewStyle("id:page-edge-top")?.opacity).toBe(0);
    expect(app.layout("text:nsh-starter")!.y).toBeGreaterThan(safe.top + 20);
    const head = app.layout("id:page-edge-top")!.height;
    if (os === "ios") expect(head).toBeGreaterThan(safe.top * 1.9);
    else expect(head).toBe(safe.top + 16);
    const bottom = app.layout("id:page-edge-bottom")!;
    expect(bottom.y + bottom.height).toBe(PHONE.height);
    expect(bottom.height).toBe(((os === "ios" ? 64 : 72) + safe.bottom) / 2);
    await app.scroll("id:home-scroll", 200);
    await app.waitUntil(() => app.viewStyle("id:page-edge-top")?.opacity === 1, { timeout: 5000 });
  }
});

test("the_phone_header_fade_keeps_the_approved_shape", async () => {
  const approved = [
    { os: "ios", top: 62, bottom: 34, height: 122, strong: 49.6 },
    { os: "android", top: 28, bottom: 0, height: 88, strong: 22.4 },
  ] as const;
  for (const { os, top, bottom, height, strong } of approved) {
    const fade = phoneHeaderFade(top);
    expect(fade.height).toBe(height);
    expect(Math.abs(fade.full * fade.height - strong)).toBeLessThan(0.001);
    const app = await open("..", { clock: { time: 0 }, ...PHONE, platform: os, safeArea: { top, bottom, left: 0, right: 0 } });
    await app.waitFor("id:page-native_vs_app");
    await app.press("id:page-native_vs_app");
    await app.waitFor("id:native-scroll");
    await app.waitUntil(() => app.layout("id:page-edge-top")?.height === height, { timeout: 5000 });
    expect(app.viewStyle("id:page-edge-top")?.opacity).toBe(0);
  }
});

test("the_sidebar_top_fades_only_once_scrolled", async () => {
  const app = await open("..", { clock: { time: 0 }, width: 1100, height: 500, platform: "macos" });
  await app.waitFor("id:sidebar-scroll");
  expect(app.viewStyle("id:sidebar-edge-top")?.opacity).toBe(0);
  await app.scroll("id:sidebar-scroll", 200);
  await app.waitUntil(() => app.viewStyle("id:sidebar-edge-top")?.opacity === 1, { timeout: 5000 });
});

test("the_sidebar_fades_end_at_its_bars_with_rows_below_them_clear", async () => {
  const app = await open("..", { clock: { time: 0 }, width: 1100, height: 500, platform: "macos" });
  await app.waitFor("id:sidebar-scroll");
  const top = app.layout("id:sidebar-edge-top")!;
  const bottom = app.layout("id:sidebar-edge-bottom")!;
  expect(top.y).toBe(0);
  expect(top.height).toBe(52);
  expect(bottom.height).toBe(44);
  expect(bottom.y + bottom.height).toBe(500);
  expect(app.layout("id:nav-home")!.y).toBeGreaterThanOrEqual(top.height);
  expect(EDGE_FULL).toBe(0);
});

test("a_see_through_sidebar_fades_its_rows_and_paints_no_tint", async () => {
  const layers = async (style: string) => {
    const modules = { nsh: { platform: { name: "macos", os: "macos", version: "26.0", desktop: true, idiom: "desktop", catalyst: false } } };
    const app = await open("..", { clock: { time: 0 }, width: 1100, height: 500, platform: "macos", colorScheme: "dark", modules, storage: { "app.config": JSON.stringify({ schema_version: 2, theme: "dark", interface_style: style }) } });
    await app.waitFor("id:sidebar-scroll");
    const find = (nodes: LayoutTreeNode[]): LayoutTreeNode | undefined => {
      for (const node of nodes) {
        const found = node.testID === "sidebar-edge-bottom" ? node : find(node.children);
        if (found) return found;
      }
      return undefined;
    };
    return find(app.layoutTree())!.children.length;
  };
  expect(await layers("glass")).toBe(BLUR_STEPS.length);
  expect(await layers("classic")).toBe(BLUR_STEPS.length);
  expect(await layers("transparent")).toBe(0);
  expect(await layers("solid")).toBe(1);
});
