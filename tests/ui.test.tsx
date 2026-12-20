import { expect, open, test } from "nsh/test";
import theme from "../themes/theme.json";
import { CUSTOM_TOKENS, hue, mixWithWhite, withAlpha } from "../src/ui/Tokens";
import { DIALOG, GROUND_MAC, GROUND_WINDOWS, IN_APP, PANEL, TINT_DARK, TINT_LIGHT, TOAST, WASH_DARK, WASH_LIGHT, ground, overlay, plain, supportsGlass, windowAttributes } from "../src/ui/Glass";
import type { OS } from "nsh";
import type { App, Platform } from "nsh/test";

/** The manager's timer ticks every 50 ms and the exit needs frames of its own: step the clock. */
async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

const EVERY_OS: OS[] = ["ios", "android", "macos", "windows", "linux", "web"];

function declared(): Record<string, unknown> {
  const vars = theme.cssVars as Record<string, Record<string, unknown>>;
  return { ...vars.theme, ...vars.light, ...vars.dark };
}

test("every_custom_token_is_declared", () => {
  const names = declared();
  for (const name of CUSTOM_TOKENS) expect(names[name]).toBeDefined();
});

test("the_ground_is_opaque_without_glass_or_without_a_window_material", () => {
  const background = "#111111";
  for (const os of EVERY_OS) {
    for (const version of [26, 15, 31]) {
      const classic = ground(background, false, os, version, true);
      expect(classic).toEqual(plain(background));
    }
  }
  expect(ground(background, true, "android", 31, true).fill).toBe(background);
  expect(ground(background, true, "web", 0, false).fill).toBe(background);
});

test("the_ground_takes_the_system_material_of_each_desktop", () => {
  const dark = "#0c0e11";
  const light = "#f6f7f9";
  const liquid = ground(dark, true, "macos", 26, true);
  expect(liquid.glass && liquid.blur === null && liquid.macosBackdrop === null).toBe(true);
  expect(liquid.tint).toBe(withAlpha(dark, TINT_DARK));
  expect(liquid.fill).toBe(withAlpha(dark, WASH_DARK));

  const liquidLight = ground(light, true, "macos", 26, false);
  expect(liquidLight.glass).toBe(true);
  expect(liquidLight.tint).toBe(withAlpha(light, TINT_LIGHT));
  expect(liquidLight.fill).toBe(withAlpha(mixWithWhite(light, 0.45), WASH_LIGHT));

  const tinted = "#fdf6e3";
  const wash = ground(tinted, true, "macos", 26, false);
  expect(wash.fill).toBe(withAlpha(mixWithWhite(tinted, 0.45), WASH_LIGHT));
  const drift = Math.abs(hue(wash.fill) - hue(tinted)) * (360 / 360);
  expect(drift).toBeLessThan(4);

  const preLiquid = ground(dark, true, "macos", 15, true);
  expect(!preLiquid.glass && preLiquid.tint === null && preLiquid.blur === null).toBe(true);
  expect(preLiquid.fill).toBe(withAlpha(dark, GROUND_MAC));
  expect(preLiquid.macosBackdrop).toEqual({ material: "underWindowBackground", blending: "behindWindow", state: "active" });

  const windows = ground(dark, true, "windows", 10, true);
  expect(windows.fill).toBe(withAlpha(dark, GROUND_WINDOWS));
  expect(!windows.glass && windows.tint === null && windows.blur === null).toBe(true);
  expect(windows.macosBackdrop).toBeNull();
});

test("overlays_frost_where_something_blurs_behind_them", () => {
  const panel = "#1e2023";
  for (const os of EVERY_OS) {
    expect(overlay(panel, "dialog", false, os, 26)).toEqual(plain(panel));
  }
  for (const os of ["windows", "linux"] as OS[]) {
    const opaque = overlay(panel, "toast", true, os, 26);
    expect(opaque.fill).toBe(panel);
    expect(!opaque.glass && opaque.blur === null).toBe(true);
  }
  const liquid = overlay(panel, "popover", true, "macos", 26);
  expect(liquid.glass && liquid.tint === null && liquid.macosBackdrop === null).toBe(true);
  expect(liquid.blur).toEqual({ radius: 28, saturate: 1.7 });
  expect(liquid.fill).toBe(withAlpha(panel, PANEL));
  expect(overlay(panel, "toast", true, "macos", 26).fill).toBe(withAlpha(panel, TOAST));
  const frosted = overlay(panel, "dialog", true, "macos", 15);
  expect(frosted.glass).toBe(false);
  expect(frosted.blur).toEqual({ radius: 24, saturate: 1.4 });
  expect(frosted.fill).toBe(withAlpha(panel, DIALOG));
  for (const [os, version] of [
    ["ios", 18],
    ["android", 31],
    ["web", 0],
  ] as const) {
    const inApp = overlay(panel, "popover", true, os, version);
    expect(!inApp.glass && inApp.tint === null).toBe(true);
    expect(inApp.blur).toEqual({ radius: 24, saturate: 1.6 });
    expect(inApp.fill).toBe(withAlpha(panel, IN_APP));
  }
  for (const [os, version] of [
    ["ios", 26],
    ["android", 33],
  ] as const) {
    const nativeGlass = overlay(panel, "popover", true, os, version);
    expect(nativeGlass.glass && nativeGlass.tint === null).toBe(true);
    expect(nativeGlass.blur).toEqual({ radius: 24, saturate: 1.6 });
    expect(nativeGlass.fill).toBe(withAlpha(panel, IN_APP));
  }
});

test("supports_glass_matches_liquid_and_android_13", () => {
  expect(supportsGlass("macos", 26)).toBe(true);
  expect(supportsGlass("macos", 15)).toBe(false);
  expect(supportsGlass("ios", 26)).toBe(true);
  expect(supportsGlass("ios", 18)).toBe(false);
  expect(supportsGlass("android", 33)).toBe(true);
  expect(supportsGlass("android", 31)).toBe(false);
  expect(supportsGlass("windows", 11)).toBe(false);
  expect(supportsGlass("linux", 6)).toBe(false);
  expect(supportsGlass("web", 0)).toBe(false);
});

test("the_window_material_follows_the_style_and_windows_only_moves_its_backdrop", () => {
  for (const os of EVERY_OS) {
    expect(windowAttributes(false, os)).toEqual({ transparent: false, backdrop: "none" });
    expect(windowAttributes(true, os)).toEqual({ transparent: os === "macos", backdrop: os === "windows" ? "popover" : "none" });
  }
});

test("the_shell_root_paints_the_ground_of_its_style", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {}, colorScheme: "light" });
  const classic = app.viewStyle("id:shell-root")!;
  expect(classic.backgroundColor).toBe("#ffffffff");
  await app.press("label:Toggle glass");
  const glass = app.viewStyle("id:shell-root")!;
  expect(glass.backgroundColor).toBe(withAlpha("#ffffff", GROUND_MAC));
  expect(app.texts()).toContain("glass on");
  expect(app.viewStyle("id:painted")!.backgroundColor).toBe(withAlpha("#ffffff", GROUND_MAC));
});

test("on_macos_26_the_ground_is_liquid_glass", async () => {
  const app = await open("./ui_app.tsx", {
    platform: "macos", width: 800, height: 600, clock: {}, colorScheme: "light",
    modules: { nsh: { platform: { name: "macos", os: "macos", version: "26.0", idiom: "desktop", desktop: true, catalyst: false, select: () => undefined } } },
  });
  await app.press("label:Toggle glass");
  const fill = app.viewStyle("id:shell-root")!.backgroundColor!;
  expect(fill).toBe(withAlpha(mixWithWhite("#ffffff", 0.45), WASH_LIGHT));
});

test("a_toast_shows_its_message_and_leaves_after_its_timeout", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.shows("text:Saved to disk")).toBe(false);
  await app.press("label:Show toast");
  await app.waitFor("text:Saved to disk");
  expect(app.texts()).toContain("Swipe to dismiss");
  await runFor(app, 3000);
  expect(app.shows("text:Saved to disk")).toBe(true);
  await runFor(app, 4000);
  await app.waitFor("text:Saved to disk", { state: "gone" });
});

test("a_toast_action_runs_and_dismisses_the_toast", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  await app.press("label:Show toast with action");
  await app.waitFor("text:Undo available");
  await app.press("role:button[Undo]");
  expect(app.texts()).toContain("chosen 1");
  await runFor(app, 1000);
  expect(app.shows("text:Undo available")).toBe(false);
});

test("a_button_shows_its_label_and_a_disabled_one_takes_no_presses", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.texts()).toContain("Saved 0 times");
  await app.press("id:save");
  expect(app.texts()).toContain("Saved 1 times");
  await expect(app.press("id:no")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  await app.press("id:search");
  expect(app.texts()).toContain("searched 1");
});

test("buttons_are_glass_capsules_with_bigger_type_on_touch", async () => {
  const sizes: [Platform, number[], number[]][] = [
    ["macos", [28, 34, 40], [13, 14, 15]],
    ["ios", [40, 46, 52], [15, 16, 17]],
    ["android", [40, 46, 52], [15, 16, 17]],
  ];
  for (const [os, heights, fonts] of sizes) {
    const app = await open("./ui_app.tsx", { platform: os, width: 800, height: 900, clock: {} });
    expect([app.layout("id:btn-secondary")!.height, app.layout("id:save")!.height, app.layout("id:btn-ghost")!.height]).toEqual(heights);
    const label = (id: string, text: string) => app.spanStyle(`id:${id} >> text:${text}`);
    expect([label("btn-secondary", "Secondary").fontSize, label("save", "Saved 0 times").fontSize, label("btn-ghost", "Ghost").fontSize]).toEqual(fonts);
    expect(label("save", "Saved 0 times").fontWeight).toBe(600);
    expect(app.viewStyle("id:save")!.cornerRadii).toEqual([9999, 9999, 9999, 9999]);
    const search = app.layout("id:search")!;
    expect(search.width).toBe(search.height);
    expect(app.viewStyle("id:search")!.cornerRadii).toEqual(Array(4).fill(search.height / 2));
  }
});

test("each_button_variant_takes_its_tint_and_a_foreground_label", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 900, clock: {}, colorScheme: "light" });
  const fill = (id: string) => app.viewStyle(id)!.backgroundColor ?? null;
  const primary = fill("id:swatch-primary")!;
  const destructive = fill("id:swatch-destructive")!;
  const foreground = app.spanStyle("id:ink-foreground >> text:ink")!.color;
  expect(fill("id:save")).toBe(primary);
  expect(fill("id:btn-danger")).toBe(destructive);
  expect(fill("id:btn-ghost")).toBeNull();
  expect(fill("id:btn-secondary")).not.toBeNull();
  expect(app.spanStyle("id:save >> text:Saved 0 times").color).toBe(app.spanStyle("id:ink-on-primary >> text:ink on primary")!.color);
  expect(app.spanStyle("id:btn-secondary >> text:Secondary").color).toBe(foreground);
  expect(app.spanStyle("id:btn-ghost >> text:Ghost").color).toBe(foreground);
  await app.press("label:Toggle glass");
  expect(fill("id:save")).toBe(withAlpha(primary, 0.85));
  expect(fill("id:btn-secondary")).toBe(withAlpha(fill("id:swatch-background")!, 0.5));
  expect(fill("id:search")).toBe(withAlpha(fill("id:swatch-background")!, 0.5));
});

test("a_dialog_card_shows_while_open_and_escape_cancels_it", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.shows("id:dialog-card")).toBe(false);
  await app.press("label:Open dialog");
  await app.waitFor("id:dialog-card");
  expect(app.viewStyle("id:dialog-card")!.backgroundColor).toBe("#ffffff" + "ff");
  await app.keyboard.press("escape");
  await app.waitFor("id:dialog-card", { state: "gone" });
});

test("a_sheet_closes_from_its_back_button", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  await app.press("label:Open sheet");
  await app.waitFor("text:Sheet content");
  await app.press("label:Close sheet");
  await app.waitFor("text:Sheet content", { state: "gone" });
});

test("a_dropdown_menu_opens_and_its_entry_is_chosen", async () => {
  const app = await open("./ui_app.tsx", { platform: "macos", width: 800, height: 600, clock: {} });
  expect(app.shows("text:Second")).toBe(false);
  await app.press("text:Menu");
  await app.waitFor("text:Second");
  await app.press("text:Second");
  expect(app.texts()).toContain("chosen 2");
  await app.waitFor("text:Second", { state: "gone" });
});
